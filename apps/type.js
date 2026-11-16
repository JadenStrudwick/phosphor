// Text effects for interfaces: decrypt reveals, typewriter, tearing glitch,
// a ticker and rolling counters. All are pure functions of time, so they are
// easy to reuse on a real page.
import { scramble, typewriter, wrapText, glitch, mulberry32, Surface } from 'phosphor';

const BODY = 'Type is the interface. Reveal it, stagger it, tear it, count it — every effect on this screen is a pure function of a progress value between zero and one, so the same code drives a terminal, a canvas or a DOM node.';
const TICKER = 'SYSTEMS NOMINAL ▪ UPLINK 99.2% ▪ 14 PROGRAMS LOADED ▪ FRAME BUDGET 16.6MS ▪ NO DEPENDENCIES ▪ ';

export default {
  title: 'type',
  tagline: 'text effects // reveal, type, tear, tick',
  description: 'Press G to glitch. The loop restarts every cycle.',
  fps: 30,
  theme: 'volt',
  keys: { g: 'glitch now' },
  params: {
    cycle: { label: 'cycle seconds', type: 'range', min: 4, max: 20, step: 1, value: 10 },
    tear: { label: 'glitch amount', type: 'range', min: 0, max: 0.6, step: 0.05, value: 0.25 },
    word: { type: 'choice', options: ['SIGNAL', 'PHOSPHOR', 'HELLO', 'RUN 07'], value: 'SIGNAL' },
  },
  init: () => ({ kick: -9 }),
  key(ctx, k) {
    if (k !== 'g') return false;
    ctx.state.kick = ctx.t;
    return true;
  },
  draw(ctx, s) {
    const th = ctx.theme, P = ctx.params, T = P.cycle, t = ctx.t % T, W = s.w;
    const ease = (a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

    // 1 — block headline resolving out of noise (scramble works on any string)
    const head = scramble(P.word, ease(0.2, 1.6), ctx.t, 'ABCDEFGHKMNPRSTXZ0123456789');
    const sx = Surface.bigTextWidth(P.word, 3) < W - 8 ? 3 : 2, sy = sx === 3 ? 2 : 1;
    s.bigText(4, 2, head, th.accent, { sx, sy });
    const y0 = 3 + 5 * sy;

    // 2 — one-line decrypt with a different glyph set
    s.text(4, y0 + 1, scramble('A GLYPH RUNTIME FOR SIMULATION, ART AND INTERFACE', ease(1.2, 3), ctx.t), th.fg);
    s.text(4, y0 + 2, scramble('EST. 2026 ▪ BUILD 0.1.0 ▪ ALL SYSTEMS', ease(1.8, 3.4), ctx.t, '01'), th.dim);

    // 3 — typewriter paragraph with a block cursor
    const lines = wrapText(BODY, Math.min(64, W - 8)), total = lines.join('\n').length;
    let budget = Math.floor(ease(3, 3 + T * 0.4) * total);
    lines.forEach((l, i) => {
      const part = typewriter(l, Math.min(1, budget / Math.max(1, l.length)), ctx.frame % 16 < 8 ? '█' : ' ');
      s.text(4, y0 + 4 + i, part, th.fg);
      budget = Math.max(0, budget - l.length - 1);
    });

    // 4 — rolling counters
    const cy = y0 + 5 + lines.length;
    const roll = (label, target, x) => {
      const v = Math.round(target * (1 - Math.pow(1 - ease(2, 5.5), 3)));
      s.text(x, cy, label, th.dim);
      s.bigText(x, cy + 1, String(v).padStart(String(target).length, '0'), th.accent2, { sx: 2, sy: 1 });
    };
    if (cy + 7 < s.h) { roll('FRAMES', 5400, 4); roll('STARS', 12000, 42); if (W > 96) roll('CELLS', 3936, 86); }

    // 5 — ticker along the bottom
    const off = Math.floor(ctx.t * 12) % TICKER.length;
    s.fill(0, s.h - 1, W, 1, ' ', th.bg, th.accent);
    s.text(0, s.h - 1, (TICKER.slice(off) + TICKER.repeat(Math.ceil(W / TICKER.length) + 1)).slice(0, W), th.bg, th.accent);

    // 6 — tearing glitch at the start of each cycle and on demand
    const since = Math.min(t, ctx.t - ctx.state.kick);
    if (since < 0.35 && P.tear > 0) glitch(s, mulberry32(ctx.frame), P.tear * (1 - since / 0.35), 10);
  },
};
