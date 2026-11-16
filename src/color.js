// Colors are packed 0xRRGGBB integers. -1 means "transparent / leave as is".

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const rgb = (r, g, b) => ((r & 255) << 16) | ((g & 255) << 8) | (b & 255);
export const hex = (s) => parseInt(String(s).replace('#', ''), 16);

export function mix(a, b, t) {
  t = clamp(t);
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  return rgb(ar + (((b >> 16) & 255) - ar) * t, ag + (((b >> 8) & 255) - ag) * t, ab + ((b & 255) - ab) * t);
}

export function scale(c, k) {
  return rgb(Math.min(255, ((c >> 16) & 255) * k), Math.min(255, ((c >> 8) & 255) * k), Math.min(255, (c & 255) * k));
}

/** Build a palette function t∈[0,1] → color from evenly spaced stops. */
export function gradient(stops) {
  const lut = new Int32Array(256);
  const n = stops.length - 1;
  for (let i = 0; i < 256; i++) {
    const f = (i / 255) * n;
    const k = Math.min(n - 1, Math.floor(f));
    lut[i] = mix(stops[k], stops[k + 1], f - k);
  }
  const fn = (t) => lut[t <= 0 ? 0 : t >= 1 ? 255 : (t * 255) | 0];
  fn.lut = lut;
  return fn;
}

const theme = (bg, fg, dim, faint, accent, accent2, warn, stops) => ({
  bg, fg, dim, faint, accent, accent2, warn, ramp: gradient(stops),
});

/** Themes: flat, loud, high-contrast. `ramp` maps intensity → color for fields. */
export const themes = {
  volt: theme(0x07090a, 0xe8f0e0, 0x76826f, 0x262d24, 0xc2fe0b, 0x00e5ff, 0xff3d2e,
    [0x07090a, 0x10301a, 0x2f8a1f, 0xc2fe0b, 0xffffff]),
  ion: theme(0x05060d, 0xe4e8ff, 0x6c7396, 0x1f2338, 0x4d6bff, 0xc2fe0b, 0xff3d6e,
    [0x05060d, 0x101a5c, 0x2b3bff, 0x00e5ff, 0xffffff]),
  flare: theme(0x0c0605, 0xffeedd, 0x8f746a, 0x33211c, 0xff4d00, 0xff2a8a, 0xffe600,
    [0x0c0605, 0x4a0d1e, 0xd61f4f, 0xff6a00, 0xffe9a8]),
  mono: theme(0x0a0a0a, 0xf2f2f2, 0x7a7a7a, 0x2a2a2a, 0xf2f2f2, 0x9a9a9a, 0xff3d2e,
    [0x0a0a0a, 0x333333, 0x808080, 0xcccccc, 0xffffff]),
  paper: theme(0xe9e6dc, 0x111111, 0x77736a, 0xcbc7bb, 0xff3d00, 0x1a2bff, 0xd10056,
    [0xe9e6dc, 0xc9c2ae, 0xff8a3c, 0xff3d00, 0x111111]),
};
export const themeNames = Object.keys(themes);

/** Glyph ramps, dark → bright. */
export const ramps = {
  ascii: ' .:-=+*#%@',
  tech: ' .·:;+=xX$#',
  blocks: ' ░▒▓█',
  dots: ' ·∙•●',
  bars: ' ▁▂▃▄▅▆▇█',
  lines: ' ╌─━═╪╬',
  binary: ' 01',
};
