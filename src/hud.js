// The shell chrome: header bar, status line and the auto-generated params panel.

const PANEL = 26;

export function layout(rt) {
  const { cols, rows } = rt;
  if (!rt.hud || cols < 48 || rows < 12) return { x: 0, y: 0, w: cols, h: rows, panel: 0, hud: false };
  const panel = rt.defs.length && cols >= 84 ? PANEL : 0;
  return { x: 1, y: 2, w: cols - 2 - panel, h: rows - 4, panel, hud: true };
}

function fmt(v, d) {
  if (d.step >= 1) return String(Math.round(v));
  return v.toFixed(Math.min(3, Math.ceil(-Math.log10(d.step))));
}

function wrap(text, width) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    if (line && (line + ' ' + word).length > width) { out.push(line); line = word; } else line = line ? line + ' ' + word : word;
  }
  if (line) out.push(line);
  return out;
}

export function drawHud(rt) {
  rt.hits = [];
  const r = rt.rect;
  if (!r.hud) return;
  const s = rt.screen, th = rt.theme, app = rt.app, { cols, rows } = rt;

  // header
  let x = s.text(0, 0, '█', th.accent);
  x = s.text(x, 0, ` ${String(app.title ?? app.name).toUpperCase()} `, th.bg, th.accent);
  x = s.text(x, 0, '▓▒░', th.accent);
  const meta = `${rt.themeName.toUpperCase()} ▪ ${r.w}×${r.h} ▪ T+${rt.t.toFixed(1).padStart(7, '0')} `;
  if (app.tagline) s.text(x + 1, 0, `// ${app.tagline}`.toUpperCase().slice(0, Math.max(0, cols - x - meta.length - 3)), th.dim);
  s.textRight(cols, 0, meta, th.dim);

  // rules + margin ticks
  for (let i = 0; i < cols; i++) {
    s.set(i, 1, i % 10 === 0 ? '┬' : '─', th.faint);
    s.set(i, rows - 2, i % 10 === 0 ? '┴' : '─', th.faint);
  }
  for (let y = r.y; y < r.y + r.h; y += 5) { s.set(0, y, '▪', th.faint); s.set(cols - 1, y, '▪', th.faint); }

  // status line
  const still = app.fps === 0;
  x = s.text(0, rows - 1, rt.paused ? ' ‖ HOLD ' : still ? ' ■ STILL ' : ' ▶ LIVE ', th.bg, rt.paused ? th.warn : th.accent);
  const hints = (still ? '' : 'SPC hold · ') + 'R reset · T theme · H hud' + (rt.defs.length ? ' · [ ] select · , . adjust' : '') + ' · Q exit';
  s.text(x + 1, rows - 1, hints.slice(0, Math.max(0, cols - x - 20)), th.dim);
  s.textRight(cols, rows - 1, still ? '▌▐▌▌▐ 1 FRAME ' : `▌▐▌▌▐ ${String(Math.round(rt.fps)).padStart(3, '0')} FPS `, th.dim);

  if (!r.panel) return;
  const px = r.x + r.w + 1, pw = r.panel - 2, bottom = r.y + r.h;
  s.vline(px - 1, r.y, r.h, '│', th.faint);
  let y = r.y;
  s.text(px + 1, y, 'PARAMS', th.accent);
  s.textRight(px + pw, y, String(rt.defs.length).padStart(2, '0'), th.dim);
  y += 2;
  rt.defs.forEach((d, i) => {
    const tall = d.type === 'range' ? 3 : 2;
    if (y + tall - 1 > bottom) return;
    const sel = i === rt.sel, v = rt.params[d.key];
    s.text(px, y, sel ? '▶' : ' ', th.accent);
    s.text(px + 1, y, d.label.toUpperCase().slice(0, pw - 9), sel ? th.fg : th.dim);
    rt.hits.push({ i, x: px, y, w: pw, slider: false });
    if (d.type === 'range') {
      s.textRight(px + pw, y, fmt(v, d), sel ? th.accent : th.fg);
      const bw = pw - 1, k = Math.round(((v - d.min) / (d.max - d.min || 1)) * (bw - 1));
      for (let j = 0; j < bw; j++) s.set(px + 1 + j, y + 1, j === k ? '█' : j < k ? '━' : '─', j <= k ? (sel ? th.accent : th.fg) : th.faint);
      rt.hits.push({ i, x: px + 1, y: y + 1, w: bw, slider: true });
    } else if (d.type === 'toggle') s.textRight(px + pw, y, v ? '■ ON' : '□ OFF', v ? th.accent : th.dim);
    else if (d.type === 'text') s.textRight(px + pw, y, String(v).toUpperCase().slice(0, 12), th.fg);
    else if (d.type === 'choice') s.textRight(px + pw, y, `‹ ${String(v).toUpperCase()} ›`, sel ? th.accent : th.fg);
    else s.textRight(px + pw, y, '[ RUN ]', sel ? th.accent : th.fg);
    y += tall;
  });
  for (const [k, desc] of Object.entries(app.keys ?? {})) {
    if (y >= bottom) break;
    s.text(px + 1, y, k.toUpperCase().slice(0, 5), th.accent2);
    s.text(px + 7, y++, String(desc).slice(0, pw - 7), th.dim);
  }
  if (app.description) {
    const lines = wrap(app.description, pw - 1);
    const y0 = bottom - lines.length;
    if (y0 > y) lines.forEach((l, i) => s.text(px + 1, y0 + i, l, th.dim));
  }
}
