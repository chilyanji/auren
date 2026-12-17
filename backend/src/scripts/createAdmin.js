import mongoose from 'mongoose';

import { connectDB, disconnectDB, ensureIndexes } from '../config/db.js';
import '../models/all.js';
import User from '../models/User.js';
import { users as seedUsers } from './seedData.js';

/**
 * Phase 13: creates the shop owner's admin account, or resets one.
 *
 *     npm run create-admin -- --email owner@example.com --name "Shop Owner"
 *     npm run create-admin -- --email owner@example.com --remove-seed-users
 *
 * The password is typed at a hidden prompt. Where there is no keyboard
 * (CI, a host's shell), set ADMIN_PASSWORD for that one command instead.
 *
 * If the email already exists, that account becomes an admin and gets the
 * new password; sessions signed in with the old password stop working.
 *
 * --remove-seed-users deletes the demo accounts from seedData.js
 * (admin@sillage.in, buyer@sillage.in). Their passwords are published in
 * the source code, so a live shop must not keep them.
 *
 * It connects to MONGO_URI. To act on the live database, set MONGO_URI in
 * the terminal for this one command (it takes precedence over backend/.env).
 */

const argValue = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  const v = i > -1 ? process.argv[i + 1] : undefined;
  return v && !v.startsWith('--') ? v : undefined;
};
const hasFlag = (name) => process.argv.includes(`--${name}`);

/* Same rules as registration (validators/auth.validators.js). */
function passwordProblem(pw) {
  if (pw.length < 8 || pw.length > 72) return 'Password must be 8 to 72 characters';
  if (!/[A-Za-z]/.test(pw)) return 'Password must contain a letter';
  if (!/\d/.test(pw)) return 'Password must contain a number';
  return null;
}

/** Reads one line from the terminal without showing it. */
function readHidden(prompt) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) {
    return Promise.reject(new Error('No terminal to type a password into. Set ADMIN_PASSWORD for this command.'));
  }

  return new Promise((resolve) => {
    let value = '';
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();

    const finish = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
      stdout.write('\n');
      resolve(value);
    };

    function onData(chunk) {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') return finish();
        if (ch === '\u0003') {                       // Ctrl+C
          stdin.setRawMode(false);
          stdout.write('\n');
          process.exit(130);
        }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);   // Backspace
        else if (ch >= ' ') value += ch;
      }
      return undefined;
    }

    stdin.on('data', onData);
  });
}

async function getPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  const first = await readHidden('New admin password (typing is hidden): ');
  const problem = passwordProblem(first);
  if (problem) throw new Error(problem);
  const second = await readHidden('Type it again: ');
  if (first !== second) throw new Error('The two passwords do not match');
  return first;
}

(async () => {
  const email = argValue('email')?.trim().toLowerCase();
  const name = argValue('name')?.trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: npm run create-admin -- --email owner@example.com [--name "Shop Owner"] [--remove-seed-users]');
    process.exit(1);
  }
  if (name && name.length > 80) {
    console.error('Name is too long (80 characters at most)');
    process.exit(1);
  }

  const password = await getPassword();
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);

  await connectDB();
  console.log(`[admin] database "${mongoose.connection.name}" on ${mongoose.connection.host}`);

  // The unique index on email is what stops two accounts sharing one address.
  const { failed } = await ensureIndexes();
  for (const f of failed) console.warn(`[admin] index build failed for ${f.model}: ${f.error}`);

  const existing = await User.findOne({ email }).select('+password');
  if (existing) {
    existing.role = 'admin';
    existing.isActive = true;
    existing.password = password;          // hashed by the pre('save') hook
    if (name) existing.name = name;
    await existing.save();
    console.log(`[admin] ${email} updated: role admin, new password set`);
  } else {
    await User.create({ name: name || 'Store Admin', email, password, role: 'admin' });
    console.log(`[admin] ${email} created as admin`);
  }

  if (hasFlag('remove-seed-users')) {
    const demoEmails = seedUsers.map((u) => u.email.toLowerCase()).filter((e) => e !== email);
    const { deletedCount } = await User.deleteMany({ email: { $in: demoEmails } });
    console.log(`[admin] removed ${deletedCount} demo account(s): ${demoEmails.join(', ')}`);
  }

  console.log('[admin] done. Sign in on the shop at /login, then open /admin.');
  await disconnectDB();
  process.exit(0);
})().catch(async (err) => {
  console.error(`[admin] failed: ${err.message}`);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
