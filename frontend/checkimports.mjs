// frontend/checkimports.mjs   —  run:  node checkimports.mjs
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const SRC  = 'src';
const EXTS = ['', '.js', '.jsx', '.ts', '.tsx', '/index.js', '/index.jsx'];

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : (/\.(jsx?|tsx?)$/.test(e.name) ? [p] : []);
  });
}

let missing = 0;
for (const file of walk(SRC)) {
  const text = readFileSync(file, 'utf8');
  for (const [, spec] of text.matchAll(/(?:import|from)\s+["'](\.[^"']+)["']/g)) {
    const base = resolve(dirname(file), spec);
    const ok = EXTS.some((e) => existsSync(base + e) && statSync(base + e).isFile());
    if (!ok) { console.log(`MISSING  ${file}  ->  ${spec}`); missing++; }
  }
}
console.log(missing ? `\n${missing} unresolved relative import(s)` : '\nAll relative imports resolve.');