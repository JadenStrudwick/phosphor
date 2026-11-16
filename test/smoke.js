// Smoke test: every app must run headless at two sizes without throwing, and
// the browser host must survive a few frames against a stubbed DOM.
import { renderApp, Runtime } from '../src/index.js';
import { appNames, loadApp } from '../src/node/index.js';

let failed = 0;
const appCache = {};
const check = (label, fn) => {
  try { const t = performance.now(); fn(); console.log(`ok    ${label.padEnd(28)} ${(performance.now() - t).toFixed(0)}ms`); } catch (e) { failed++; console.log(`FAIL  ${label}\n      ${e.stack.split('\n').slice(0, 3).join('\n      ')}`); }
};

for (const name of appNames()) {
  const app = (appCache[name] = await loadApp(name));
  check(`${name} 100x32`, () => renderApp(app, { seconds: 1 }));
  check(`${name} 40x14 no hud`, () => renderApp(app, { seconds: 0.3, cols: 40, rows: 14, hud: false }));
  check(`${name} input`, () => {
    const rt = new Runtime(app, { cols: 90, rows: 30 });
    rt.tick(1 / 30);
    rt.pointerEvent({ type: 'move', x: 20, y: 10 }); rt.pointerEvent({ type: 'down', x: 20, y: 10 });
    rt.tick(1 / 30);
    rt.pointerEvent({ type: 'move', x: 24, y: 12 }); rt.pointerEvent({ type: 'up', x: 24, y: 12 });
    for (const k of ['[', ']', '.', ',', 't', 'n', 'g', '2', 'right', ' ', ' ', 'h', 'h', 'r']) rt.key(k);
    for (let i = 0; i < rt.defs.length; i++) { rt.sel = i; rt.adjust(1); rt.tick(1 / 30); rt.adjust(-1); }
    rt.tick(1 / 30);
    if (rt.error) throw rt.error;
  });
}

// ---- browser host against a stub DOM
const calls = { fillRect: 0, fillText: 0 };
const ctx2d = { fillRect() { calls.fillRect++; }, fillText() { calls.fillText++; }, measureText: () => ({ width: 9 }), set font(v) {}, set fillStyle(v) {}, set globalAlpha(v) {}, set textBaseline(v) {}, set textAlign(v) {} };
const listeners = {};
const canvas = { width: 0, height: 0, getContext: () => ctx2d, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 700 }), addEventListener: (t, f) => { listeners[t] = f; }, removeEventListener() {}, setPointerCapture() {} };
let rafCb = null;
globalThis.window = { devicePixelRatio: 2, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false }) };
globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = (f) => { rafCb = f; return 1; };
globalThis.cancelAnimationFrame = () => {};
const { mount } = await import('../src/web/mount.js');
check('web mount (stub DOM)', () => {
  const host = mount(canvas, null, { hud: true, keyboard: false });
  let now = performance.now();
  for (const name of ['fluid', 'galaxy', 'site']) {
    host.load({ ...appCache[name] });
    for (let i = 0; i < 5; i++) { now += 40; const f = rafCb; rafCb = null; f?.(now); }
    listeners.pointerdown({ clientX: 300, clientY: 200, pointerId: 1 });
    listeners.pointermove({ clientX: 320, clientY: 210 });
    listeners.pointerup({ clientX: 320, clientY: 210 });
    now += 40; rafCb?.(now);
    if (host.runtime.error) throw host.runtime.error;
  }
  if (host.cols !== 266 || host.rows !== 77) throw new Error(`unexpected grid ${host.cols}x${host.rows}`);
  if (!calls.fillRect) throw new Error('nothing drawn');
  host.destroy();
});
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
