// Reusable 2D incompressible fluid (Jos Stam's "stable fluids").
// The grid is W×H cells with a one-cell border; index with fluid.ix(x, y)
// where x ∈ [1, W], y ∈ [1, H]. Velocities are in cells per second.

function setBnd(b, x, W, H, open = false) {
  const R = W + 2;
  // b: 0 scalar, 1 x-velocity, 2 y-velocity, 3 pressure. `open` lets flow through the left/right walls.
  for (let i = 1; i <= W; i++) {
    x[i] = b === 2 ? -x[i + R] : x[i + R];
    x[i + (H + 1) * R] = b === 2 ? -x[i + H * R] : x[i + H * R];
  }
  for (let j = 1; j <= H; j++) {
    const flip = open ? b === 3 : b === 1;
    x[j * R] = flip ? -x[1 + j * R] : x[1 + j * R];
    x[W + 1 + j * R] = flip ? -x[W + j * R] : x[W + j * R];
  }
  x[0] = 0.5 * (x[1] + x[R]);
  x[W + 1] = 0.5 * (x[W] + x[W + 1 + R]);
  x[(H + 1) * R] = 0.5 * (x[1 + (H + 1) * R] + x[H * R]);
  x[W + 1 + (H + 1) * R] = 0.5 * (x[W + (H + 1) * R] + x[W + 1 + H * R]);
}

function linSolve(b, x, x0, a, c, iters, W, H, open) {
  const R = W + 2, ic = 1 / c;
  for (let k = 0; k < iters; k++) {
    for (let j = 1; j <= H; j++) {
      for (let i = 1, n = 1 + j * R; i <= W; i++, n++) x[n] = (x0[n] + a * (x[n - 1] + x[n + 1] + x[n - R] + x[n + R])) * ic;
    }
    setBnd(b, x, W, H, open);
  }
}

function advect(b, d, d0, u, v, dt, W, H, open) {
  const R = W + 2;
  for (let j = 1; j <= H; j++) {
    for (let i = 1, n = 1 + j * R; i <= W; i++, n++) {
      let x = i - dt * u[n], y = j - dt * v[n];
      x = x < 0.5 ? 0.5 : x > W + 0.5 ? W + 0.5 : x;
      y = y < 0.5 ? 0.5 : y > H + 0.5 ? H + 0.5 : y;
      const i0 = x | 0, j0 = y | 0, s1 = x - i0, t1 = y - j0, m = i0 + j0 * R;
      d[n] = (1 - s1) * ((1 - t1) * d0[m] + t1 * d0[m + R]) + s1 * ((1 - t1) * d0[m + 1] + t1 * d0[m + 1 + R]);
    }
  }
  setBnd(b, d, W, H, open);
}

export class Fluid {
  /**
   * opts: { channels: number of dye fields (default 1),
   *         iterations: pressure solver iterations (default 12),
   *         open: true lets flow pass through the left/right walls (wind tunnel) }
   */
  constructor(W, H, opts = {}) {
    this.W = W; this.H = H; this.R = W + 2;
    this.iterations = opts.iterations ?? 12;
    this.open = !!opts.open;
    const n = (W + 2) * (H + 2), f = () => new Float32Array(n);
    this.u = f(); this.v = f(); this.u0 = f(); this.v0 = f(); this.tmp = f(); this.curl = f();
    this.dye = Array.from({ length: opts.channels ?? 1 }, f);
    this.solid = null; // optional Uint8Array(n): 1 = obstacle
  }

  ix(x, y) { return x + y * this.R; }

  clear() {
    this.u.fill(0); this.v.fill(0);
    for (const d of this.dye) d.fill(0);
  }

  /** Mark obstacle cells with fn(x, y) => boolean, x ∈ [1,W], y ∈ [1,H]. */
  setSolid(fn) {
    this.solid = new Uint8Array(this.u.length);
    for (let y = 1; y <= this.H; y++) for (let x = 1; x <= this.W; x++) this.solid[x + y * this.R] = fn(x, y) ? 1 : 0;
  }

  /** Add velocity (du, dv) and `amount` of dye in a soft disc. */
  splat(cx, cy, radius, du, dv, amount = 0, channel = 0) {
    const { W, H, R, u, v } = this, d = this.dye[channel], r2 = radius * radius;
    for (let j = Math.max(1, Math.floor(cy - radius)); j <= Math.min(H, Math.ceil(cy + radius)); j++) {
      for (let i = Math.max(1, Math.floor(cx - radius)); i <= Math.min(W, Math.ceil(cx + radius)); i++) {
        const q = ((i - cx) ** 2 + (j - cy) ** 2) / r2;
        if (q > 1) continue;
        const k = 1 - q, n = i + j * R;
        u[n] += du * k; v[n] += dv * k;
        if (amount) d[n] += amount * k;
      }
    }
  }

  _project(u, v, p, div) {
    const { W, H, R, open } = this;
    for (let j = 1; j <= H; j++) {
      for (let i = 1, n = 1 + j * R; i <= W; i++, n++) {
        div[n] = -0.5 * (u[n + 1] - u[n - 1] + v[n + R] - v[n - R]);
        p[n] = 0;
      }
    }
    setBnd(0, div, W, H); setBnd(3, p, W, H, open);
    linSolve(3, p, div, 1, 4, this.iterations, W, H, open);
    for (let j = 1; j <= H; j++) {
      for (let i = 1, n = 1 + j * R; i <= W; i++, n++) {
        u[n] -= 0.5 * (p[n + 1] - p[n - 1]);
        v[n] -= 0.5 * (p[n + R] - p[n - R]);
      }
    }
    setBnd(1, u, W, H, open); setBnd(2, v, W, H, open);
    const s = this.solid;
    if (s) for (let n = 0; n < s.length; n++) if (s[n]) { u[n] = 0; v[n] = 0; }
  }

  /**
   * Advance by dt. opts:
   *   viscosity  velocity diffusion (cells²/s)
   *   vorticity  confinement strength: re-injects swirl lost to numerical damping
   *   fade       dye decay per second
   *   drag       velocity decay per second
   *   buoyancy   upward force per unit of dye channel 0 (smoke / fire)
   */
  step(dt, opts = {}) {
    const { viscosity = 0, vorticity = 0, fade = 0, drag = 0, buoyancy = 0 } = opts;
    const { W, H, R, u, v, u0, v0, tmp, curl, open } = this;

    if (buoyancy) {
      const t = this.dye[0], k = buoyancy * dt;
      for (let n = 0; n < t.length; n++) v[n] -= t[n] * k;
    }
    if (vorticity > 0) {
      for (let j = 1; j <= H; j++) for (let i = 1, n = 1 + j * R; i <= W; i++, n++) curl[n] = 0.5 * (v[n + 1] - v[n - 1] - (u[n + R] - u[n - R]));
      const e = vorticity * dt;
      for (let j = 2; j < H; j++) {
        for (let i = 2, n = 2 + j * R; i < W; i++, n++) {
          const dx = Math.abs(curl[n + 1]) - Math.abs(curl[n - 1]), dy = Math.abs(curl[n + R]) - Math.abs(curl[n - R]);
          const len = Math.hypot(dx, dy) + 1e-5;
          u[n] += e * (dy / len) * curl[n];
          v[n] -= e * (dx / len) * curl[n];
        }
      }
    }

    const a = viscosity * dt;
    if (a > 0) { linSolve(1, u0, u, a, 1 + 4 * a, 6, W, H, open); linSolve(2, v0, v, a, 1 + 4 * a, 6, W, H, open); } else { u0.set(u); v0.set(v); }
    this._project(u0, v0, u, v);
    advect(1, u, u0, u0, v0, dt, W, H, open); advect(2, v, v0, u0, v0, dt, W, H, open);
    this._project(u, v, u0, v0);
    if (drag) { const k = Math.exp(-drag * dt); for (let n = 0; n < u.length; n++) { u[n] *= k; v[n] *= k; } }

    const keep = Math.exp(-fade * dt), s = this.solid;
    for (const d of this.dye) {
      tmp.set(d);
      advect(0, d, tmp, u, v, dt, W, H, open);
      if (s) { for (let n = 0; n < d.length; n++) d[n] = s[n] ? 0 : d[n] * keep; } else if (fade) for (let n = 0; n < d.length; n++) d[n] *= keep;
    }
  }
}
