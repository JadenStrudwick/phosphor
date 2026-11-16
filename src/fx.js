// Text and surface effects.

/** Deterministic hash of an integer → [0,1). */
export function hash1(n) {
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

const NOISE = '!<>-_\\/[]{}—=+*^?#01▓▒░';

/**
 * "Decrypt" reveal. progress 0→1 resolves the text left to right; unresolved
 * characters flicker through `glyphs`. `t` is time in seconds (drives flicker).
 */
export function scramble(text, progress, t = 0, glyphs = NOISE) {
  const chars = [...String(text)], n = chars.length, g = [...glyphs];
  const edge = progress * (n + 6) - 6, tick = Math.floor(t * 18);
  return chars.map((c, i) => {
    if (c === ' ' || i <= edge) return c;
    if (i > edge + 6) return ' ';
    return g[Math.floor(hash1(i * 131 + tick * 7919) * g.length)];
  }).join('');
}

/** progress 0→1 types the text out; pass a cursor glyph to show one while typing. */
export function typewriter(text, progress, cursor = '') {
  const chars = [...String(text)], k = Math.floor(Math.min(1, Math.max(0, progress)) * chars.length);
  return chars.slice(0, k).join('') + (k < chars.length ? cursor : '');
}

/** Greedy word wrap → array of lines. */
export function wrapText(text, width) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      if (line && (line + ' ' + word).length > width) { out.push(line); line = word; } else line = line ? line + ' ' + word : word;
    }
    out.push(line);
  }
  return out;
}

/**
 * Horizontal tearing: shift random rows of a surface sideways.
 * amount 0..1 is the fraction of rows affected; rng is a () => [0,1) source.
 */
export function glitch(s, rng, amount = 0.1, maxShift = 8) {
  for (let y = 0; y < s.h; y++) {
    if (rng() > amount) continue;
    const dx = Math.round((rng() - 0.5) * 2 * maxShift);
    if (!dx) continue;
    const o = y * s.w;
    for (const buf of [s.ch, s.fg, s.bg]) {
      const row = buf.slice(o, o + s.w);
      for (let x = 0; x < s.w; x++) buf[o + x] = row[(x - dx + s.w * 4) % s.w];
    }
  }
}
