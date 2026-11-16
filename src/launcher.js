import { mix } from './color.js';
import { fbm } from './util.js';

/** The built-in program picker. `apps` is [{ name, title, tagline, error }]. */
export function createLauncher(apps, { brand = 'PHOSPHOR' } = {}) {
  return {
    name: 'launcher', title: brand, tagline: 'glyph runtime // select a program', fps: 20,
    init: () => ({ sel: 0 }),
    key(ctx, k) {
      const st = ctx.state, n = apps.length;
      if (!n) return false;
      if (k === 'up' || k === 'k') st.sel = (st.sel + n - 1) % n;
      else if (k === 'down' || k === 'j') st.sel = (st.sel + 1) % n;
      else if (k === 'enter') ctx.exit({ launch: apps[st.sel].name });
      else if (/^[1-9]$/.test(k) && +k <= n) ctx.exit({ launch: apps[+k - 1].name });
      else return false;
      return true;
    },
    draw(ctx, s) {
      const th = ctx.theme, st = ctx.state, p = ctx.pointer, t = ctx.t;
      const backdrop = (v) => mix(th.bg, th.faint, v * 1.6);
      s.field((u, v) => fbm(u * 5 + t * 0.06, v * 3 - t * 0.04) * (0.3 + 0.7 * u), { ramp: '  ·:░▒', palette: backdrop });
      const sx = ctx.w >= 70 ? 2 : 1;
      s.bigText(3, 2, brand, th.accent, { sx });
      s.text(3, 8, `GLYPH SIMULATION PLATFORM ▪ ${String(apps.length).padStart(2, '0')} PROGRAMS LOADED`, th.dim);
      s.text(3, 9, '↑ ↓ + ENTER, A NUMBER KEY, OR CLICK', th.faint);
      const w = Math.min(ctx.w - 6, 76);
      // one row per entry when space is tight, and a window that follows the selection
      const avail = ctx.h - 11, step = apps.length * 2 <= avail ? 2 : 1;
      const visible = Math.max(1, Math.floor(avail / step));
      const first = Math.max(0, Math.min(apps.length - visible, st.sel - (visible >> 1)));
      for (let i = first; i < Math.min(apps.length, first + visible); i++) {
        const a = apps[i], y = 11 + (i - first) * step;
        const hot = p.inside && Math.floor(p.y) === y && p.x >= 3 && p.x < 3 + w;
        if (hot && (p.dx || p.dy)) st.sel = i;
        const on = st.sel === i;
        const fg = on ? th.bg : th.fg, bg = on ? th.accent : null;
        if (on) s.fill(3, y, w, 1, ' ', fg, bg);
        s.text(4, y, `${String(i + 1).padStart(2, '0')} ${on ? '▶' : '▪'} ${a.name.toUpperCase()}`.slice(0, 24), fg, bg);
        const note = a.error ? `FAULT: ${a.error}` : a.tagline ?? a.description ?? '';
        s.text(30, y, String(note).slice(0, Math.max(0, w - 28)), on ? th.bg : a.error ? th.warn : th.dim, bg);
        if (hot && p.pressed) ctx.exit({ launch: a.name });
      }
      if (first > 0) s.text(1, 11, '▲', th.dim);
      if (first + visible < apps.length) s.text(1, 11 + (visible - 1) * step, '▼', th.dim);
      if (!apps.length) s.text(3, 11, 'NO PROGRAMS FOUND — run `phosphor new <name>`', th.warn);
    },
  };
}

/** A stand-in app that just displays a load error. */
export function errorApp(name, err) {
  return {
    name, title: name, tagline: 'failed to load', fps: 0,
    draw(ctx, s) {
      s.text(1, 1, ' ▓ LOAD FAULT ', ctx.theme.bg, ctx.theme.warn);
      String(err?.stack ?? err).split('\n').slice(0, ctx.h - 4).forEach((l, i) => s.text(1, 3 + i, l.slice(0, ctx.w - 2), i ? ctx.theme.dim : ctx.theme.warn));
    },
  };
}
