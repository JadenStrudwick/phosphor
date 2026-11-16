// A personal website, prototyped as one micro app: nav, a hero with a live
// simulation behind the name, project cards with running previews, an about
// page and a contact page. All copy is placeholder — swap CONTENT for your own.
import { Embed, Surface, scramble, typewriter, wrapText, glitch, mulberry32, mix } from 'phosphor';
import ink from './ink.js';
import spiral from './spiral.js';
import reaction from './reaction.js';
import attractor from './attractor.js';
import globe from './globe.js';

const CONTENT = {
  name: 'JADEN',
  role: 'SOFTWARE ▪ SIMULATION ▪ INTERFACES',
  blurb: 'Placeholder bio. I build tools, simulations and odd interfaces. This page is a prototype: every panel is a live program, not an image.',
  work: [
    { app: spiral, params: { stars: 5000, spin: true }, title: 'SPIRAL', year: '2026', text: 'Density-wave galaxy. 5k stars, braille halftone.' },
    { app: reaction, params: { preset: 'coral', speed: 8 }, title: 'REACTION', year: '2026', text: 'Gray-Scott chemistry on half-block pixels.' },
    { app: attractor, params: { points: 80 }, title: 'ATTRACTOR', year: '2025', text: 'Two-line formula, a hundred thousand iterations.' },
  ],
  facts: [['RUST', 0.8], ['TYPESCRIPT', 0.9], ['GLSL', 0.6], ['PHYSICS', 0.7]],
  links: [['EMAIL', 'hello@example.com'], ['GITHUB', 'github.com/example'], ['RSS', 'example.com/feed.xml']],
};
const PAGES = ['HOME', 'WORK', 'ABOUT', 'CONTACT'];

export default {
  title: 'site',
  tagline: 'personal site prototype // live panels',
  description: 'Click the nav or press 1-4 / ← →. Each panel is a running program.',
  fps: 30,
  theme: 'ion',
  keys: { '1-4': 'pages', '← →': 'prev / next' },

  init(ctx) {
    return { page: 0, since: 0, embeds: new Map(), copied: null };
  },

  go(ctx, page) {
    const st = ctx.state, n = PAGES.length;
    st.page = (page + n) % n; st.since = ctx.t;
  },

  key(ctx, k) {
    if (/^[1-4]$/.test(k)) this.go(ctx, +k - 1);
    else if (k === 'right' || k === 'tab') this.go(ctx, ctx.state.page + 1);
    else if (k === 'left') this.go(ctx, ctx.state.page - 1);
    else return false;
    return true;
  },

  // one Embed per slot, created on first use and resized to its box
  embed(ctx, key, app, w, h, params) {
    const m = ctx.state.embeds;
    let e = m.get(key);
    if (!e) m.set(key, (e = new Embed(app, w, h, { params })));
    e.resize(w, h);
    return e;
  },

  draw(ctx, s) {
    const st = ctx.state, th = ctx.theme, ui = ctx.ui, W = s.w, H = s.h, age = ctx.t - st.since;

    // ---- page body (rows 2 .. H-2)
    const top = 2, bh = H - 3;
    if (st.page === 0) this.home(ctx, s, top, bh, age);
    else if (st.page === 1) this.work(ctx, s, top, bh, age);
    else if (st.page === 2) this.about(ctx, s, top, bh, age);
    else this.contact(ctx, s, top, bh, age);
    if (age < 0.25) glitch(s, mulberry32(ctx.frame), 0.5 * (1 - age / 0.25), 12);

    // ---- nav bar (drawn last so it stays crisp)
    s.fill(0, 0, W, 2, ' ', th.fg, th.bg);
    s.text(1, 0, ` ${CONTENT.name} `, th.bg, th.accent);
    let x = W - 1;
    for (let i = PAGES.length - 1; i >= 0; i--) {
      const label = `${i + 1} ${PAGES[i]}`;
      x -= label.length + 4;
      if (ui.button(x, 0, label, { active: st.page === i })) this.go(ctx, i);
      x -= 1;
    }
    s.hline(0, 1, W, '─', th.faint);
    s.hline(0, H - 1, W, ' ', th.dim);
    s.text(1, H - 1, `/${PAGES[st.page].toLowerCase()}`, th.accent);
    s.textRight(W - 1, H - 1, '© 2026 ▪ BUILT WITH PHOSPHOR ▪ PLACEHOLDER CONTENT', th.faint);
  },

  home(ctx, s, top, bh, age) {
    const th = ctx.theme, W = s.w;
    // live wind-tunnel sim with the name as the obstacle, dimmed so text stays readable
    const e = this.embed(ctx, 'hero', ink, W, bh, { word: CONTENT.name, streams: 7, wind: 30 });
    e.draw(ctx, s, 0, top);
    const y = top + Math.round(bh / 2) + Math.max(4, Math.round(bh * 0.2));
    const role = scramble(CONTENT.role, Math.min(1, age / 1.2), ctx.t);
    s.textCenter(W / 2, y, ` ${role} `, th.fg, th.bg);
    if (age > 1.2 && ctx.ui.button(Math.round(W / 2) - 8, y + 2, 'SEE THE WORK →')) this.go(ctx, 1);
  },

  work(ctx, s, top, bh, age) {
    const th = ctx.theme, ui = ctx.ui, W = s.w, items = CONTENT.work;
    const cols = W >= 90 ? 3 : 1, gap = 2, cw = Math.floor((W - 2 - gap * (cols - 1)) / cols);
    const ch = cols === 3 ? bh - 3 : Math.floor((bh - 2) / items.length) - 1;
    s.text(1, top, scramble('SELECTED WORK', Math.min(1, age / 0.6), ctx.t), th.accent);
    s.textRight(W - 1, top, `${String(items.length).padStart(2, '0')} ENTRIES`, th.dim);
    items.forEach((it, i) => {
      const x = 1 + (cols === 3 ? i * (cw + gap) : 0), y = top + 2 + (cols === 3 ? 0 : i * (ch + 1));
      const hot = ui.hot(x, y, cw, ch);
      s.box(x, y, cw, ch, hot ? th.accent : th.faint, { style: hot ? 'heavy' : 'light' });
      const pw = cw - 2, ph = Math.max(3, ch - 6);
      // the preview is a live program; only the hovered one receives the pointer
      this.embed(ctx, 'work' + i, it.app, pw, ph, it.params).draw(ctx, s, x + 1, y + 1, { input: hot });
      s.hline(x + 1, y + 1 + ph, pw, '─', hot ? th.accent : th.faint);
      s.text(x + 2, y + 2 + ph, `${String(i + 1).padStart(2, '0')} ${it.title}`, hot ? th.accent : th.fg);
      s.textRight(x + cw - 2, y + 2 + ph, it.year, th.dim);
      wrapText(it.text, pw - 2).slice(0, 2).forEach((l, k) => s.text(x + 2, y + 3 + ph + k, l, th.dim));
    });
  },

  about(ctx, s, top, bh, age) {
    const th = ctx.theme, ui = ctx.ui, W = s.w;
    const gw = Math.min(Math.floor(W * 0.42), bh * 2);
    this.embed(ctx, 'globe', globe, gw, bh, { spin: 0.6 }).draw(ctx, s, W - gw, top, { input: false });
    const tw = Math.min(56, W - gw - 4);
    s.bigText(2, top + 1, 'ABOUT', th.accent, { sx: 2 });
    const lines = wrapText(CONTENT.blurb, tw), total = lines.join(' ').length;
    let budget = Math.floor(Math.min(1, age / 2.5) * total);
    lines.forEach((l, i) => {
      s.text(2, top + 8 + i, typewriter(l, Math.min(1, budget / Math.max(1, l.length)), '█'), th.fg);
      budget = Math.max(0, budget - l.length - 1);
    });
    const y = top + 10 + lines.length;
    CONTENT.facts.forEach(([label, v], i) => {
      if (y + i * 2 >= top + bh) return;
      ui.label(2, y + i * 2, label.padEnd(11));
      ui.meter(14, y + i * 2, Math.min(30, tw - 14), v * Math.min(1, age / (1 + i * 0.3)), i % 2 ? th.accent2 : th.accent);
    });
  },

  contact(ctx, s, top, bh, age) {
    const th = ctx.theme, ui = ctx.ui, W = s.w, st = ctx.state;
    s.field((u, v) => 0.5 + 0.5 * Math.sin(u * 30 + Math.sin(v * 9 + ctx.t * 0.6) * 3 - ctx.t), { y: top, h: bh, ramp: '  ·:', palette: (t) => mix(th.bg, th.faint, t * 1.4) });
    s.bigText(2, top + 1, 'CONTACT', th.accent, { sx: W > 70 ? 2 : 1 });
    CONTENT.links.forEach(([label, value], i) => {
      const y = top + 9 + i * 3;
      if (y >= top + bh - 1) return;
      s.text(2, y, label.padEnd(8), th.dim);
      s.text(11, y, scramble(value, Math.min(1, age / (0.8 + i * 0.3)), ctx.t), th.fg);
      if (ui.button(Math.min(W - 12, 11 + value.length + 3), y, 'COPY')) st.copied = { label, t: ctx.t };
    });
    if (st.copied && ctx.t - st.copied.t < 1.5) s.text(2, top + bh - 2, ` ${st.copied.label} NOTED (placeholder: wire up the clipboard on a real page) `, th.bg, th.accent2);
  },
};
