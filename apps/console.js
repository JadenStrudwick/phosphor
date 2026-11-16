// An interactive micro app built from the immediate-mode widgets in ctx.ui.
// Buttons, toggles and sliders return their result straight from draw().
export default {
  title: 'console',
  tagline: 'micro app // immediate-mode widgets',
  description: 'A toy reactor panel. Click things.',
  fps: 20,
  keys: { v: 'vent' },

  init: () => ({ power: 0.4, rods: 0.5, heat: 0.2, cooling: true, armed: false, hist: [], log: ['SYS READY'], trips: 0 }),

  say(st, t, msg) {
    st.log.push(`${t.toFixed(1).padStart(6, '0')} ${msg}`);
    if (st.log.length > 40) st.log.shift();
  },

  key(ctx, k) {
    if (k !== 'v') return false;
    ctx.state.heat *= 0.4; this.say(ctx.state, ctx.t, 'MANUAL VENT');
    return true;
  },

  update(ctx) {
    const st = ctx.state, dt = ctx.dt;
    const out = st.power * (1 - st.rods * 0.85);
    st.heat += (out * 0.5 - (st.cooling ? 0.22 : 0.04) * st.heat) * dt;
    st.heat = Math.max(0, st.heat);
    if (st.heat > 1) {
      st.heat = 0.5; st.rods = 1; st.trips++;
      this.say(st, ctx.t, st.armed ? 'SCRAM — RODS IN' : 'OVERHEAT — AUTO SCRAM');
    }
    if (ctx.frame % 4 === 0) { st.hist.push(out + (ctx.rng() - 0.5) * 0.03); if (st.hist.length > 200) st.hist.shift(); }
  },

  draw(ctx, s) {
    const st = ctx.state, ui = ctx.ui, th = ctx.theme;
    const W = Math.min(ctx.w - 2, 92), col = Math.floor(W / 2);
    const out = st.power * (1 - st.rods * 0.85);

    const a = ui.panel(1, 1, col - 1, 11, 'CONTROL');
    const sw = a.w - 12;
    ui.label(a.x, a.y + 1, 'POWER');
    st.power = ui.slider(a.x + 8, a.y + 1, sw, st.power);
    s.textRight(a.x + a.w, a.y + 1, `${Math.round(st.power * 100)}%`.padStart(4), th.fg);
    ui.label(a.x, a.y + 3, 'RODS');
    st.rods = ui.slider(a.x + 8, a.y + 3, sw, st.rods, 0, 1, th.accent2);
    s.textRight(a.x + a.w, a.y + 3, `${Math.round(st.rods * 100)}%`.padStart(4), th.fg);
    const cooling = ui.toggle(a.x, a.y + 5, 'COOLANT LOOP', st.cooling);
    if (cooling !== st.cooling) { st.cooling = cooling; this.say(st, ctx.t, `COOLANT ${cooling ? 'ON' : 'OFF'}`); }
    st.armed = ui.toggle(a.x + 18, a.y + 5, 'ARM SCRAM', st.armed);
    if (ui.button(a.x, a.y + 7, 'VENT')) { st.heat *= 0.4; this.say(st, ctx.t, 'MANUAL VENT'); }
    if (ui.button(a.x + 10, a.y + 7, 'SCRAM', { color: th.warn })) { st.rods = 1; this.say(st, ctx.t, 'OPERATOR SCRAM'); }
    if (ui.button(a.x + 21, a.y + 7, 'RESET')) ctx.restart();

    const b = ui.panel(col + 1, 1, W - col, 11, 'TELEMETRY');
    const hot = st.heat > 0.75;
    ui.label(b.x, b.y + 1, 'CORE TEMP');
    ui.meter(b.x + 11, b.y + 1, b.w - 17, st.heat, hot ? th.warn : th.accent);
    s.textRight(b.x + b.w, b.y + 1, `${Math.round(280 + st.heat * 900)}K`, hot ? th.warn : th.fg);
    ui.label(b.x, b.y + 3, 'OUTPUT');
    ui.meter(b.x + 11, b.y + 3, b.w - 17, out, th.accent2);
    s.textRight(b.x + b.w, b.y + 3, `${Math.round(out * 840)}MW`, th.fg);
    ui.label(b.x, b.y + 5, 'LOAD HISTORY');
    ui.spark(b.x, b.y + 6, b.w, st.hist, { min: 0, max: 1 });
    s.text(b.x, b.y + 8, hot && ctx.frame % 10 < 5 ? ' ▲ THERMAL WARNING ' : '', th.bg, th.warn);
    s.textRight(b.x + b.w, b.y + 8, `TRIPS ${String(st.trips).padStart(2, '0')}`, th.dim);

    const lh = Math.max(3, ctx.h - 14);
    const c = ui.panel(1, 13, W, lh, 'EVENT LOG');
    st.log.slice(-c.h).forEach((l, i, arr) => s.text(c.x, c.y + i, l.slice(0, c.w), i === arr.length - 1 ? th.fg : th.dim));
  },
};
