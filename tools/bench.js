#!/usr/bin/env node
// Measure simulation + draw cost per frame for every app (no presentation).
//   node tools/bench.js [--size 160x45] [--frames 90]
import { Runtime } from '../src/index.js';
import { appNames, loadApp } from '../src/node/index.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [cols, rows] = arg('size', '160x45').split('x').map(Number), frames = +arg('frames', 90);
console.log(`grid ${cols}x${rows}, ${frames} frames after 30 warm-up\n`);
console.log('app          ms/frame   max fps   budget@30fps');
for (const name of appNames()) {
  const rt = new Runtime(await loadApp(name), { cols, rows, hud: false });
  for (let i = 0; i < 30; i++) rt.tick(1 / 30);
  const t0 = performance.now();
  for (let i = 0; i < frames; i++) { rt.dirty = true; rt.tick(1 / 30); }
  const ms = (performance.now() - t0) / frames;
  console.log(`${name.padEnd(12)} ${ms.toFixed(2).padStart(8)} ${String(Math.round(1000 / ms)).padStart(9)}   ${((ms / 33.3) * 100).toFixed(0).padStart(4)}%${rt.error ? '  ERROR ' + rt.error.message : ''}`);
}
