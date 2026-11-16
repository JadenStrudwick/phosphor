import { Runtime } from '../runtime.js';

const ON = '\x1b[?1049h\x1b[?25l\x1b[?1000h\x1b[?1002h\x1b[?1003h\x1b[?1006h';
const OFF = '\x1b[?1006l\x1b[?1003l\x1b[?1002l\x1b[?1000l\x1b[0m\x1b[?25h\x1b[?1049l';
const SEQ = { '[A': 'up', '[B': 'down', '[C': 'right', '[D': 'left', OA: 'up', OB: 'down', OC: 'right', OD: 'left' };

/**
 * Run an app full-screen in the terminal (truecolor, mouse, resize).
 * Resolves with the value passed to ctx.exit(), or undefined on quit.
 */
export function runTerminal(app, opts = {}) {
  const out = process.stdout, inp = process.stdin;
  if (!out.isTTY || !inp.isTTY) throw new Error('not an interactive terminal — use `phosphor render` or `phosphor serve` instead');
  const rt = new Runtime(app, { ...opts, cols: out.columns, rows: out.rows });
  let prev = null;

  function present() {
    const s = rt.screen, n = s.w * s.h;
    if (!prev || prev.n !== n) prev = { n, ch: new Uint32Array(n).fill(0xffffffff), fg: new Int32Array(n), bg: new Int32Array(n) };
    let o = '', lf = -2, lb = -2, cx = -1, cy = -1;
    for (let y = 0; y < s.h; y++) {
      for (let x = 0; x < s.w; x++) {
        const i = x + y * s.w, c = s.ch[i], f = s.fg[i], b = s.bg[i];
        if (prev.ch[i] === c && prev.fg[i] === f && prev.bg[i] === b) continue;
        prev.ch[i] = c; prev.fg[i] = f; prev.bg[i] = b;
        if (cy !== y || cx !== x) o += `\x1b[${y + 1};${x + 1}H`;
        if (f !== lf) { o += `\x1b[38;2;${(f >> 16) & 255};${(f >> 8) & 255};${f & 255}m`; lf = f; }
        if (b !== lb) { o += b < 0 ? '\x1b[49m' : `\x1b[48;2;${(b >> 16) & 255};${(b >> 8) & 255};${b & 255}m`; lb = b; }
        o += String.fromCodePoint(c);
        cx = x + 1; cy = y;
      }
    }
    if (o) out.write(o);
  }

  return new Promise((resolve) => {
    let last = performance.now(), done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearInterval(timer);
      inp.off('data', onData); out.off('resize', onResize); process.off('exit', restore);
      restore();
      inp.setRawMode(false); inp.pause();
      resolve(value);
    };
    const restore = () => out.write(OFF);
    const onResize = () => { prev = null; out.write('\x1b[2J'); rt.resize(out.columns, out.rows); };
    const key = (k) => { if (rt.key(k) === 'quit') finish(); };

    function onData(buf) {
      const d = buf.toString('utf8');
      let i = 0;
      while (i < d.length && !done) {
        if (d[i] === '\x1b') {
          const m = /^\x1b\[<(\d+);(\d+);(\d+)([Mm])/.exec(d.slice(i));
          if (m) {
            const b = +m[1], x = +m[2] - 1, y = +m[3] - 1;
            if (!(b & 64)) rt.pointerEvent({ type: b & 32 ? 'move' : m[4] === 'M' ? 'down' : 'up', x, y });
            i += m[0].length;
            continue;
          }
          const k = SEQ[d.slice(i + 1, i + 3)];
          if (k) { key(k); i += 3; continue; }
          if (i + 1 >= d.length) { key('escape'); i++; continue; }
          const end = /^\x1b\[[0-9;?]*[ -/]*[@-~]/.exec(d.slice(i)); // skip unknown CSI
          i += end ? end[0].length : 2;
          continue;
        }
        const c = String.fromCodePoint(d.codePointAt(i));
        i += c.length;
        if (c === '\x03') finish();
        else if (c === '\r' || c === '\n') key('enter');
        else if (c === '\x7f') key('backspace');
        else if (c === '\t') key('tab');
        else if (c >= ' ') key(c);
      }
    }

    rt.onExit = finish;
    out.write(ON);
    process.on('exit', restore);
    inp.setRawMode(true); inp.resume();
    inp.on('data', onData); out.on('resize', onResize);
    const timer = setInterval(() => {
      const now = performance.now();
      if (rt.tick((now - last) / 1000)) present();
      last = now;
    }, 1000 / Math.min(60, rt.app.fps || 30));
  });
}
