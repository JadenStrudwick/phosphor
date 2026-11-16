# Phosphor app guide

A Phosphor app is one ES module in `apps/<name>.js` that `export default`s a plain
object. The runtime gives it a clock, input, params and a grid of cells to draw on.
The same file runs in the terminal, the browser and headless.

```js
import { ramps } from 'phosphor';

export default {
  title: 'ripple',                 // shown in the header
  tagline: 'two-source interference',
  description: 'Shown at the bottom of the params panel.',
  fps: 30,                         // 0 = a single still frame
  theme: 'volt',                   // default theme: volt | ion | flare | mono | paper
  params: { speed: { type: 'range', min: 0, max: 4, step: 0.1, value: 1 } },

  init(ctx) { return { phase: 0 }; },            // return value becomes ctx.state
  update(ctx) { ctx.state.phase += ctx.dt * ctx.params.speed; },
  draw(ctx, s) {
    s.field((u, v) => 0.5 + 0.5 * Math.sin(Math.hypot(u - 0.5, v - 0.5) * 40 - ctx.state.phase),
      { ramp: ramps.tech, palette: ctx.theme.ramp });
  },
};
```

Only `draw` is required.

## Lifecycle

| hook | when |
| --- | --- |
| `init(ctx)` | at start, on reset (`R`), on resize, and when a param marked `reinit: true` changes. Return the state object. Size-dependent buffers belong here. |
| `update(ctx)` | once per frame while running (skipped when paused or `fps: 0`). Advance the simulation by `ctx.dt` seconds. |
| `draw(ctx, s)` | whenever the screen needs repainting. `s` is the app's `Surface`, already cleared to the theme background (set `clear: false` on the app to keep the previous frame). May run more than once per update, so keep simulation stepping in `update`. |
| `key(ctx, key)` | a key was pressed. Return `true` to consume it, otherwise the shell handles it. Keys are single characters or `up down left right enter escape backspace tab`. |
| `pointer(ctx, ev)` | optional raw pointer events: `{ type: 'down'|'up'|'move', x, y }`. Usually reading `ctx.pointer` is enough. |
| `param(ctx, key, value)` | a param changed. |

Hooks are called as methods, so helper functions on the app object are reachable as `this.helper()`.
The shell reserves `space r t h q [ ] , . enter escape` unless `key` returns `true`.
Add `keys: { n: 'step once' }` to list your own keys in the panel.

## ctx

| field | meaning |
| --- | --- |
| `ctx.w`, `ctx.h` | view size in cells |
| `ctx.t`, `ctx.dt`, `ctx.frame` | seconds since start, seconds this frame, frame count |
| `ctx.state` | whatever `init` returned |
| `ctx.params` | current param values by key |
| `ctx.theme` | `{ bg, fg, dim, faint, accent, accent2, warn, ramp(t) }` — use these instead of hard-coded colors so the `T` key re-skins your app |
| `ctx.pointer` | `{ x, y, dx, dy, down, pressed, released, inside }` in view cells; `x`/`y` are fractional in the browser; `dx`/`dy` are movement since the last frame; `pressed`/`released` are true for one frame |
| `ctx.rng()` | seeded random in [0,1); reseeded on every `init`, so runs are reproducible |
| `ctx.ui` | immediate-mode widgets (below) |
| `ctx.restart()` | re-run `init` |
| `ctx.set(key, value)` | change a param |
| `ctx.exit(value)` | leave the app |

## Params

Declared params get controls in the side panel automatically (mouse, or `[ ]` to
select and `, .` to adjust) and can be overridden from the CLI (`--set key=value`) and MCP.

```js
params: {
  speed:  { type: 'range', min: 0, max: 4, step: 0.1, value: 1, label: 'time scale' },
  stars:  { type: 'range', min: 1000, max: 9000, step: 1000, value: 4000, reinit: true },
  wrap:   { type: 'toggle', value: true },
  mode:   { type: 'choice', options: ['blocks', 'glyphs'], value: 'blocks' },
  reseed: { type: 'action', run: (ctx) => ctx.restart() },
}
```

Shorthand: a number is a range from 0 to twice its value, a boolean is a toggle, an array is a choice, a function is an action.

`{ type: 'text', value: 'HELLO' }` is a string param: shown read-only in the panel, set from code (`ctx.set`), the CLI or MCP.

## Surface

Colors are `0xRRGGBB` integers. Passing `null`/`undefined` for a glyph or color leaves that part of the cell unchanged.

| call | does |
| --- | --- |
| `s.w`, `s.h` | size in cells |
| `s.set(x, y, ch, fg, bg)` | one cell |
| `s.text(x, y, str, fg, bg)` / `textRight` / `textCenter` | strings; `text` returns the end x |
| `s.fill(x, y, w, h, ch, fg, bg)` | rectangle |
| `s.hline(x, y, w, ch, fg)` / `s.vline(x, y, h, ch, fg)` | rules |
| `s.box(x, y, w, h, fg, { style, title, bg })` | outline; style `light heavy double round` |
| `s.line(x0, y0, x1, y1, ch, fg)` | Bresenham line |
| `s.field(src, opts)` | scalar field as glyphs. `src` is `(u, v, cx, cy) => value` with u,v in [0,1], or `{ data, w, h }`. opts: `ramp`, `palette`, `min`, `max`, `x y w h`, `bg`, `transparent` |
| `s.half((px, py) => color)` | half-block pixels: a `w × 2h` grid of near-square colored pixels. The highest-fidelity way to show a 2D sim. |
| `s.bigText(x, y, str, fg, { sx, sy, bg })` | chunky 3×5 block lettering (A–Z, 0–9, `- / . : + _ ! < >`); `Surface.bigTextWidth(str, sx)` measures it |
| `s.blit(other, dx, dy)` | copy another Surface (`new Surface(w, h)`) |
| `s.toString()` / `s.toANSI()` | export |

**Dots** is a braille canvas with 2×4 dots per cell and per-dot intensity, ideal for particles:

```js
const d = new Dots(ctx.w, ctx.h);        // d.w = cols*2, d.h = rows*4 (dots are square)
d.fade(0.8);                             // multiply all intensities: trails. Or d.clear()
d.plot(x, y, 0.5);                       // accumulate; d.line(x0, y0, x1, y1, a)
d.draw(s, { palette: ctx.theme.ramp, max: 1.5, threshold: 0.05 });
```

Cells are about twice as tall as wide. `half` pixels and `Dots` dots are square;
for `field`, multiply x by `s.w / (s.h * 2)` to correct the aspect.

`d.draw` also takes `log: true` (logarithmic intensity, for densities spanning
orders of magnitude) and `dither: 0..1` (ordered halftone: density shows as dot
coverage). Galaxies and attractors want both.

`s.toSVG({ cell, bg })` exports a standalone SVG of the surface.

## Colors, ramps, helpers

```js
import { ramps, themes, gradient, mix, scale, rgb, hex, clamp,
         mulberry32, noise2, fbm, hash1, lerp, smoothstep,
         Surface, Dots, Fluid, Embed, scramble, typewriter, wrapText, glitch } from 'phosphor';
```

- `ramps`: glyph ramps dark → bright: `ascii tech blocks dots bars lines binary`. Any string works as a ramp.
- `gradient([c0, c1, ...])` → palette function `t => color`. `ctx.theme.ramp` is one.
- `mix(a, b, t)`, `scale(color, k)`, `rgb(r, g, b)`, `hex('#c2fe0b')`.
- `mulberry32(seed)` → rng; `noise2(x, y)` and `fbm(x, y, octaves)` → value noise in [0,1].

## Fluid

```js
import { Fluid } from 'phosphor';
const f = new Fluid(ctx.w, ctx.h * 2, { channels: 2 });   // { open: true } = wind tunnel (flow passes left/right walls)
f.splat(x, y, radius, du, dv, dyeAmount, channel);        // add velocity and dye in a soft disc
f.setSolid((x, y) => isObstacle);                         // optional obstacles
f.step(dt, { viscosity, vorticity, fade, drag, buoyancy }); // buoyancy lifts dye channel 0 (smoke, fire)
// read f.dye[c][f.ix(x, y)], x ∈ [1, W], y ∈ [1, H]; f.u / f.v are velocities
```

See `apps/fluid.js` (two dyes), `apps/smoke.js` (buoyancy), `apps/ink.js` (open tunnel + obstacles).

## Text effects

```js
import { scramble, typewriter, wrapText, glitch } from 'phosphor';
scramble('HELLO', progress, ctx.t)        // decrypt-style reveal, progress 0→1
typewriter('HELLO', progress, '█')        // typed out, optional cursor
wrapText(longString, width)               // → lines
glitch(s, rng, amount, maxShift)          // tear random rows of a surface sideways
```

## Apps inside apps

```js
import { Embed } from 'phosphor';
import galaxy from './galaxy.js';
const e = new Embed(galaxy, 40, 12, { params: { stars: 3000 } });   // create once, keep in state
e.resize(w, h);                           // cheap when unchanged
e.draw(ctx, s, x, y, { input: true });    // steps once per parent frame, forwards the pointer, blits
```

See `apps/site.js`.

## On a web page

```js
import { mount } from '/src/web/mount.js';
import galaxy from '/apps/galaxy.js';
const host = mount(canvasElement, galaxy, { theme: 'ion', fontSize: 12, params: { stars: 4000 }, pointer: window });
host.set('speed', 2); host.setTheme('volt'); host.load(otherApp); host.destroy();
```

The canvas is sized by CSS. Panels pause off-screen and honour
`prefers-reduced-motion`. Full options are documented in `src/web/mount.js`;
`site/index.html` is a worked example.

## Widgets (ctx.ui)

Call from `draw`; each widget draws itself and returns its result for this frame.

```js
if (ui.button(x, y, 'VENT')) st.heat = 0;               // true on click. opts: { w, color, active }
st.on    = ui.toggle(x, y, 'COOLANT', st.on);           // returns the new value
st.level = ui.slider(x, y, width, st.level, 0, 1);      // drag to set
ui.meter(x, y, width, frac);                            // segmented bar
ui.spark(x, y, width, arrayOfNumbers, { min, max });    // sparkline
const inner = ui.panel(x, y, w, h, 'TITLE');            // frame; returns inner { x, y, w, h }
ui.label(x, y, 'TEXT');   ui.hot(x, y, w, h)            // hover test
```

## Recipes

- **Grid simulation** (fluid, reaction-diffusion, automata): allocate `Float32Array(ctx.w * ctx.h * 2)` in `init`, step in `update`, show with `s.half`. See `apps/fluid.js`, `apps/life.js`.
- **Particles** (galaxies, boids, attractors): typed arrays of positions, project to dot coordinates, `Dots.plot`. See `apps/galaxy.js`.
- **Shader-style animation**: no state, `s.field((u, v) => f(u, v, ctx.t))`. See `apps/warp.js`.
- **Still art**: `fps: 0`, seed from a param. See `apps/poster.js`.
- **Micro app / dashboard**: state in `init`, widgets in `draw`. See `apps/console.js`.
- **Ray-traced / raymarched scene**: per-pixel function in `s.half` or `s.field`. See `apps/blackhole.js`, `apps/solid.js`, `apps/globe.js`.
- **Multi-page site**: `apps/site.js`.

## Running

```
phosphor                 launcher in the terminal
phosphor <app>           run in the terminal
phosphor serve           browser host with hot reload at http://localhost:4173/#<app>
phosphor render <app> --seconds 3 --size 120x40 [--ansi | --svg] [--no-hud] [--set key=value]
node tools/snap.js <app> out.png      PNG preview (approximate text)
node tools/bench.js                   ms/frame for every app
node test/smoke.js                    run every app headless + the browser host on a stub DOM
phosphor new <name>      scaffold
phosphor mcp             MCP server on stdio
```

Embedding: `new Runtime(app, { cols, rows, params, theme, hud })`, then call
`rt.tick(dt)`, `rt.key(k)`, `rt.pointerEvent(ev)` and present `rt.screen`.
`renderApp(app, { seconds, cols, rows, format })` does a headless run.
