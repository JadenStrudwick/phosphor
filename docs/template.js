import { ramps } from 'phosphor';

export default {
  title: '__NAME__',
  tagline: 'describe me',
  fps: 30, // 0 = single still frame

  // Params show up as controls in the side panel and are readable as ctx.params.
  params: {
    speed: { type: 'range', min: 0, max: 4, step: 0.1, value: 1 },
    glyphs: { type: 'choice', options: ['ascii', 'tech', 'blocks'], value: 'tech' },
  },

  // Return your state; it comes back as ctx.state. Runs again on reset/resize.
  init(ctx) {
    return { phase: 0 };
  },

  update(ctx) {
    ctx.state.phase += ctx.dt * ctx.params.speed;
  },

  draw(ctx, s) {
    const { phase } = ctx.state;
    s.field((u, v) => 0.5 + 0.5 * Math.sin(u * 12 + phase) * Math.cos(v * 8 - phase), {
      ramp: ramps[ctx.params.glyphs],
      palette: ctx.theme.ramp,
    });
    s.text(2, 1, ' __NAME__ ', ctx.theme.bg, ctx.theme.accent);
  },
};
