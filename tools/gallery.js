#!/usr/bin/env node
// Render a preview PNG of every app into docs/gallery/.
import fs from 'node:fs';
import path from 'node:path';
import { renderApp } from '../src/index.js';
import { ROOT, appNames, loadApp } from '../src/node/index.js';
import { surfaceToPNG } from './snap.js';

const SECONDS = { galaxy: 17, nbody: 12, reaction: 12, fluid: 8, ink: 8, flow: 8, wordmark: 5, ridge: 4, aurora: 6, blobs: 5, topo: 5, wave: 4, smoke: 8, spiral: 5, type: 4.2, site: 5, boids: 8, attractor: 5, life: 4, console: 6 };
const out = path.join(ROOT, 'docs/gallery');
fs.mkdirSync(out, { recursive: true });
for (const name of appNames()) {
  const s = renderApp(await loadApp(name), { cols: 120, rows: 36, seconds: SECONDS[name] ?? 3, format: 'surface' });
  fs.writeFileSync(path.join(out, name + '.png'), surfaceToPNG(s));
  console.log(name);
}
