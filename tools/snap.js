#!/usr/bin/env node
// Dependency-free PNG snapshots of an app, for previews and regression checks.
// Blocks, shades, braille and box-drawing are rasterised exactly; letters use
// the built-in 3×5 font and other glyphs become a blob sized by ink coverage,
// so text is approximate. The browser host is the reference renderer.
//
//   node tools/snap.js <app> out.png [--seconds 4] [--size 120x40] [--no-hud] [--theme ion] [--set k=v]
import fs from 'node:fs';
import zlib from 'node:zlib';
import { renderApp } from '../src/index.js';
import { loadApp } from '../src/node/index.js';

const CW = 8, CH = 16;
const FONT = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755',
  I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644',
  Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
  Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616',
  6: '34652', 7: '71222', 8: '25252', 9: '25316', '-': '00700', '/': '11244', '.': '00002',
  ':': '02020', '+': '02720', _: '00007', '!': '22202', '>': '42124', '<': '12421', '=': '07070',
  '[': '64446', ']': '31113', '(': '24442', ')': '21112', '%': '51245', '#': '57575', '*': '05250',
  ',': '00024', "'": '22000', '|': '22222', '×': '05250', '·': '00200', '▪': '00200',
};
// box drawing: arms as bits up=1 down=2 left=4 right=8, value 2 = heavy
const BOXES = { '─': 12, '━': 12, '│': 3, '┃': 3, '┌': 10, '┏': 10, '┐': 6, '┓': 6, '└': 9, '┗': 9, '┘': 5, '┛': 5, '┬': 14, '┴': 13, '├': 11, '┤': 7, '┼': 15, '═': 12, '║': 3, '╔': 10, '╗': 6, '╚': 9, '╝': 5, '╭': 10, '╮': 6, '╰': 9, '╯': 5, '╌': 12, '┄': 12 };
const HEAVY = new Set('━┃┏┓┗┛═║╔╗╚╝');
const BRAILLE = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80];

export function surfaceToPNG(s, bg0 = 0) {
  const W = s.w * CW, H = s.h * CH;
  const px = Buffer.alloc(W * H * 3);
  const rect = (x, y, w, h, c, a = 1) => {
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) {
      for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) {
        const k = (i + j * W) * 3;
        px[k] += (r - px[k]) * a; px[k + 1] += (g - px[k + 1]) * a; px[k + 2] += (b - px[k + 2]) * a;
      }
    }
  };
  for (let cy = 0; cy < s.h; cy++) {
    for (let cx = 0; cx < s.w; cx++) {
      const i = cx + cy * s.w, c = s.ch[i], fg = s.fg[i], x = cx * CW, y = cy * CH;
      rect(x, y, CW, CH, s.bg[i] < 0 ? bg0 : s.bg[i]);
      if (c === 32) continue;
      const chr = String.fromCodePoint(c);
      if (c === 0x2588) rect(x, y, CW, CH, fg);
      else if (c === 0x2580) rect(x, y, CW, CH / 2, fg);
      else if (c >= 0x2581 && c <= 0x2587) { const h = (CH * (c - 0x2580)) / 8; rect(x, y + CH - h, CW, h, fg); }
      else if (c === 0x258c) rect(x, y, CW / 2, CH, fg);
      else if (c === 0x2590) rect(x + CW / 2, y, CW / 2, CH, fg);
      else if (c >= 0x2591 && c <= 0x2593) rect(x, y, CW, CH, fg, (c - 0x2590) * 0.25);
      else if (c >= 0x2800 && c < 0x2900) {
        for (let k = 0; k < 8; k++) if ((c - 0x2800) & BRAILLE[k]) rect(x + (k & 1) * 4 + 1, y + (k >> 1) * 4 + 1, 2, 2, fg);
      } else if (BOXES[chr]) {
        const m = BOXES[chr], t = HEAVY.has(chr) ? 4 : 2, mx = x + (CW - t) / 2, my = y + (CH - t) / 2;
        if (m & 1) rect(mx, y, t, CH / 2 + 1, fg);
        if (m & 2) rect(mx, y + CH / 2 - 1, t, CH / 2 + 1, fg);
        if (m & 4) rect(x, my, CW / 2 + 1, t, fg);
        if (m & 8) rect(x + CW / 2 - 1, my, CW / 2 + 1, t, fg);
      } else {
        const g = FONT[chr.toUpperCase()];
        if (g) {
          for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (+g[r] & (4 >> k)) rect(x + 1 + k * 2, y + 3 + r * 2, 2, 2, fg);
        } else rect(x + 2, y + 5, 4, 6, fg, 0.7);
      }
    }
  }
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2), pos = [], flags = {}, params = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--set') { const [k, v] = argv[++i].split('='); params[k] = v === 'true' ? true : v === 'false' ? false : isNaN(v) ? v : +v; } else if (a.startsWith('--no-')) flags[a.slice(5)] = false;
    else if (a.startsWith('--')) flags[a.slice(2)] = argv[++i];
    else pos.push(a);
  }
  const [name, out = `${name}.png`] = pos;
  const [cols, rows] = String(flags.size || '120x40').split('x').map(Number);
  const s = renderApp(await loadApp(name), { cols, rows, seconds: +(flags.seconds ?? 4), hud: flags.hud, theme: flags.theme, params, format: 'surface' });
  fs.writeFileSync(out, surfaceToPNG(s));
  console.log(`${out} ${s.w * CW}×${s.h * CH}`);
}
