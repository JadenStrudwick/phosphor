// Conway's Life on half-block pixels. Cells are coloured by age.
export default {
  title: 'life',
  tagline: 'cellular automaton b3/s23',
  description: 'Drag to paint live cells.',
  fps: 30,
  theme: 'flare',
  params: {
    rate: { label: 'gens / sec', type: 'range', min: 1, max: 30, step: 1, value: 12 },
    density: { type: 'range', min: 0.05, max: 0.6, step: 0.05, value: 0.25, reinit: true },
    wrap: { type: 'toggle', value: true },
    reseed: { type: 'action', run: (ctx) => ctx.restart() },
  },
  keys: { n: 'step once' },

  init(ctx) {
    const W = ctx.w, H = ctx.h * 2;
    const age = new Uint8Array(W * H);
    for (let i = 0; i < age.length; i++) age[i] = ctx.rng() < ctx.params.density ? 1 : 0;
    return { W, H, age, next: new Uint8Array(W * H), acc: 0, gen: 0 };
  },

  step(st, wrap) {
    const { W, H, age, next } = st;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            let xx = x + dx, yy = y + dy;
            if (wrap) { xx = (xx + W) % W; yy = (yy + H) % H; } else if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
            if (age[xx + yy * W]) n++;
          }
        }
        const a = age[x + y * W];
        next[x + y * W] = a ? (n === 2 || n === 3 ? Math.min(255, a + 1) : 0) : n === 3 ? 1 : 0;
      }
    }
    st.age = next; st.next = age; st.gen++;
  },

  key(ctx, k) {
    if (k !== 'n') return false;
    this.step(ctx.state, ctx.params.wrap);
    return true;
  },

  update(ctx) {
    const st = ctx.state, p = ctx.pointer;
    if (p.down && p.inside) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = Math.floor(p.x) + dx, y = Math.floor(p.y * 2) + dy;
        if (x >= 0 && y >= 0 && x < st.W && y < st.H && ctx.rng() < 0.6) st.age[x + y * st.W] = 1;
      }
      return; // hold the simulation while painting
    }
    st.acc += ctx.dt * ctx.params.rate;
    while (st.acc >= 1) { st.acc -= 1; this.step(st, ctx.params.wrap); }
  },

  draw(ctx, s) {
    const { W, age, gen } = ctx.state, th = ctx.theme;
    s.half((x, y) => {
      const a = age[x + y * W];
      return a === 0 ? th.bg : a === 1 ? th.fg : th.ramp(Math.max(0.3, 0.95 - a * 0.03));
    });
    s.text(1, 0, ` GEN ${String(gen).padStart(5, '0')} `, th.bg, th.accent);
  },
};
