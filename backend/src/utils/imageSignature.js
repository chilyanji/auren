/**
 * Content-based image type detection.
 *
 * NEVER trust the file extension or the Content-Type the client sent —
 * both are attacker-controlled. A file named photo.jpg declaring
 * image/jpeg can contain anything at all. The only trustworthy signal
 * is the first few bytes of the file itself.
 */

const startsWith = (buf, bytes, offset = 0) =>
  bytes.every((b, i) => buf[offset + i] === b);

const SIGNATURES = [
  {
    ext: 'jpg',
    mime: 'image/jpeg',
    test: (b) => b.length > 3 && startsWith(b, [0xff, 0xd8, 0xff]),
  },
  {
    ext: 'png',
    mime: 'image/png',
    test: (b) => b.length > 8 && startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  {
    ext: 'webp',
    mime: 'image/webp',
    // "RIFF" .... "WEBP" — the size field sits between the two markers.
    test: (b) => b.length > 12
      && startsWith(b, [0x52, 0x49, 0x46, 0x46])
      && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8),
  },
];

/** @returns { ext, mime } or null when the bytes match no allowed format. */
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  const hit = SIGNATURES.find((s) => s.test(buffer));
  return hit ? { ext: hit.ext, mime: hit.mime } : null;
}

export const ALLOWED_DESCRIPTION = 'JPEG, PNG or WebP';

/**
 * Reads intrinsic dimensions from the header. Best-effort: used for
 * display hints only, never for validation, so an unparsed header
 * degrades to nulls rather than rejecting a valid file.
 */
export function readDimensions(buffer, ext) {
  try {
    if (ext === 'png') {
      return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
    }

    if (ext === 'jpg') {
      let i = 2;
      while (i < buffer.length - 9) {
        if (buffer[i] !== 0xff) { i += 1; continue; }
        const marker = buffer[i + 1];
        // SOF0..SOF15, excluding the non-frame markers in that range.
        if (marker >= 0xc0 && marker <= 0xcf
            && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { height: buffer.readUInt16BE(i + 5), width: buffer.readUInt16BE(i + 7) };
        }
        i += 2 + buffer.readUInt16BE(i + 2);
      }
    }

    if (ext === 'webp' && buffer.slice(12, 16).toString('ascii') === 'VP8X') {
      return {
        width: 1 + buffer.readUIntLE(24, 3),
        height: 1 + buffer.readUIntLE(27, 3),
      };
    }
  } catch {
    // Malformed header — not our problem here.
  }
  return { width: null, height: null };
}
