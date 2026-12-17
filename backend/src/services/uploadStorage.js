import fs from 'node:fs/promises';
import path from 'node:path';

import express from 'express';
import mongoose from 'mongoose';

import ApiError from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { UPLOADS } from '../config/uploads.js';

/**
 * Phase 13: where uploaded product photos are kept (UPLOAD_STORAGE).
 *
 *   disk   backend/uploads/. Right for a VPS or any host with a disk
 *          that survives restarts.
 *   mongo  GridFS, in the store's own MongoDB database. Right for hosts
 *          whose disk is wiped on every restart and deploy, Render's free
 *          tier among them, and it needs no extra account. Atlas's free
 *          cluster holds 512 MB in total, so keep photos small.
 *
 * Both drivers serve the same URL, /uploads/<generated name>, so a
 * product never needs editing when the storage changes.
 *
 * Driver interface:
 *   save(filename, buffer, mime)   write a new file
 *   remove(filename)            -> { deleted: boolean }
 *   list()                      -> [{ filename, bytes, modifiedAt }]
 *   handler                        Express middleware for GET /uploads/*
 */

const ONE_WEEK_SECONDS = 7 * 24 * 60 * 60;
const MIME_BY_EXT = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/* Same rule as image.service.js: only names this app generated. */
const SERVABLE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

/* ------------------------------------------------------------------ */
/* disk                                                               */
/* ------------------------------------------------------------------ */

function insideUploadDir(filename) {
  const root = path.resolve(UPLOADS.dir);
  const target = path.resolve(root, String(filename));
  if (!target.startsWith(root + path.sep)) {
    throw ApiError.forbidden('Refusing to touch a file outside the uploads directory');
  }
  return target;
}

const diskDriver = {
  name: 'disk',

  async save(filename, buffer) {
    await fs.mkdir(UPLOADS.dir, { recursive: true });
    /* wx fails if the path exists. With a UUID name that cannot happen,
       which is the point: a silent overwrite would mean a bug. */
    await fs.writeFile(insideUploadDir(filename), buffer, { flag: 'wx' });
  },

  async remove(filename) {
    try {
      await fs.unlink(insideUploadDir(filename));
      return { deleted: true };
    } catch (err) {
      if (err.code === 'ENOENT') return { deleted: false };
      throw err;
    }
  },

  async list() {
    let names = [];
    try {
      names = await fs.readdir(UPLOADS.dir);
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
    const files = [];
    for (const filename of names) {
      const stat = await fs.stat(path.join(UPLOADS.dir, filename)).catch(() => null);
      if (stat?.isFile()) files.push({ filename, bytes: stat.size, modifiedAt: stat.mtime });
    }
    return files;
  },

  handler: express.static(UPLOADS.dir, {
    maxAge: '7d',
    index: false,          // never serve or list a directory
    fallthrough: false,    // a missing file 404s here, not at the catch-all
    /* Product photos are public and may be shown by a storefront on
       another origin, so only they are cross-origin readable. */
    setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  }),
};

/* ------------------------------------------------------------------ */
/* mongo (GridFS)                                                     */
/* ------------------------------------------------------------------ */

const BUCKET_NAME = 'uploads';   // collections uploads.files and uploads.chunks

function bucket() {
  const { db } = mongoose.connection;
  if (!db || mongoose.connection.readyState !== 1) {
    throw new ApiError(503, 'Image storage is not available right now');
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET_NAME });
}

async function findOne(filename) {
  const [file] = await bucket().find({ filename }).limit(1).toArray();
  return file ?? null;
}

const mongoDriver = {
  name: 'mongo',

  async save(filename, buffer, mime) {
    if (await findOne(filename)) throw new Error(`Refusing to overwrite ${filename}`);
    await new Promise((resolve, reject) => {
      const upload = bucket().openUploadStream(filename, { metadata: { mime } });
      upload.once('finish', resolve);
      upload.once('error', reject);
      upload.end(buffer);
    });
  },

  async remove(filename) {
    const b = bucket();
    const files = await b.find({ filename }).toArray();
    for (const f of files) await b.delete(f._id);
    return { deleted: files.length > 0 };
  },

  async list() {
    const files = await bucket().find({}).toArray();
    return files.map((f) => ({ filename: f.filename, bytes: f.length, modifiedAt: f.uploadDate }));
  },

  async handler(req, res, next) {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.set('Allow', 'GET, HEAD');
        throw new ApiError(405, 'Method not allowed');
      }

      const filename = req.path.replace(/^\/+/, '');
      if (!SERVABLE_NAME.test(filename)) throw ApiError.notFound('Image not found');

      const file = await findOne(filename);
      if (!file) throw ApiError.notFound('Image not found');

      const ext = filename.split('.').pop();
      res.set({
        'Content-Type': file.metadata?.mime ?? MIME_BY_EXT[ext],
        'Content-Length': String(file.length),
        'Cache-Control': `public, max-age=${ONE_WEEK_SECONDS}`,
        ETag: `"${file._id.toHexString()}-${file.length}"`,
        'Last-Modified': file.uploadDate.toUTCString(),
        'Cross-Origin-Resource-Policy': 'cross-origin',
      });

      // A browser that already has this exact image gets a 304, no body.
      if (req.fresh) {
        res.removeHeader('Content-Length');
        return res.status(304).end();
      }
      if (req.method === 'HEAD') return res.end();

      const stream = bucket().openDownloadStream(file._id);
      stream.once('error', (err) => {
        if (!res.headersSent) next(err);
        else res.destroy(err);
      });
      return stream.pipe(res);
    } catch (err) {
      return next(err);
    }
  },
};

/* ------------------------------------------------------------------ */

const DRIVERS = { disk: diskDriver, mongo: mongoDriver };

/** The configured driver. Read on every call, so tests can switch it. */
export function getStorage() {
  return DRIVERS[env.uploadStorage] ?? diskDriver;
}

/** Mounted at /uploads in app.js. */
export function serveUploads(req, res, next) {
  return getStorage().handler(req, res, next);
}
