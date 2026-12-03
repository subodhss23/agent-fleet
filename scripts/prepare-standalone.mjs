#!/usr/bin/env node
// Next's standalone server needs static assets and public/ next to server.js.
// Copy them after build so `npm run start` and the container behave identically.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const standalone = path.join(root, '.next', 'standalone');
if (!fs.existsSync(standalone)) {
  console.log('prepare-standalone: no standalone output (skipped)');
  process.exit(0);
}
const jobs = [
  [path.join(root, '.next', 'static'), path.join(standalone, '.next', 'static')],
  [path.join(root, 'public'), path.join(standalone, 'public')]
];
for (const [from, to] of jobs) {
  if (!fs.existsSync(from)) continue;
  fs.cpSync(from, to, { recursive: true, force: true });
}
console.log('prepare-standalone: static + public copied into .next/standalone');
