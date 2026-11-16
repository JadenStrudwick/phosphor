# Findings

What the overnight experiments showed: which rendering techniques work, which
don't, what each effect costs, and how to carry this style onto a real website.
Previews of every app are in [gallery/](gallery/) (regenerate with
`node tools/gallery.js`); run them live with `node bin/phosphor.js serve`.

## Status of the evidence

- **Verified by looking at rendered frames:** every app in `apps/`, at 120×36,
  through `tools/snap.js`. That tool rasterises blocks, shades and braille
  exactly but approximates letter shapes, so composition, colour and motion are
  checked; fine typography is not.
- **Verified in real Chrome (headless screenshots):** the full-window host
  running `fluid` (chrome, params panel, half-blocks and real fonts all render
  correctly), and the top of `site/index.html` (nav, the `ink` hero with the
  name, HTML text over the canvas). Only the first second or so of animation
  was captured, because headless virtual time yields few frames.
- **Verified by test only:** `mount()` input handling, app swapping and resize
  run against a stub DOM in `test/smoke.js`.
- **Hero switcher (real Chrome):** `/site/?hero=` painted correctly for `ridge`,
  `wave`, `flow` and `wordmark`, but headless Chrome captures the first frames
  only, so `flow` and `wordmark` were seen in the browser before their trails
  and lettering had formed. Their developed state was checked in snapshots.
- **Not seen:** the Work, About and Contact sections of `site/index.html`
  (screenshots of those timed out), anything on a phone-sized viewport, and the
  interactive terminal host. Treat those as first drafts.

## The three rendering modes, and when each wins

| mode | resolution per cell | colours per cell | best for |
| --- | --- | --- | --- |
| `s.half()` half-blocks | 1×2 pixels | 2 (fg + bg) | continuous fields: fluid, smoke, reaction-diffusion, black hole |
| `Dots` braille | 2×4 dots | 1 | particles and point clouds: galaxies, flocks, attractors |
| `s.field()` glyph ramp | 1 sample | 1 (+bg) | the "ASCII" look itself: shaded solids, planet, tunnel |

1. **Half-blocks are the workhorse.** Pixels come out square and every pixel
   gets its own colour, so a 120×36 grid is a real 120×72 image. Fluid-type
   sims look far better this way than through glyph ramps. This is the mode to
   reach for first for anything continuous.
2. **Braille needs two fixes to look good**, both now in `Dots.draw`:
   - `log: true` — linear intensity blows dense regions out to a white blob.
     Logarithmic mapping keeps a galaxy's core and its faint tail both readable.
   - `dither: 0..1` — without it every dot in a populated cell lights up and a
     disc reads as flat grey. Ordered dithering across the 8 dots turns density
     into dot coverage, a halftone. This single change is what made `galaxy`
     and `spiral` look like galaxies. 0.5–0.8 is the useful range.
3. **Glyph ramps carry the identity but not the detail.** They are one sample
   per cell, so use them where the character texture *is* the point (`solid`,
   `globe`, `warp`), and split the job: glyph picks brightness, colour picks
   material. `globe` does this and stays legible.
4. **Scale particle weight with canvas area.** Weights tuned at full screen
   saturate in a small card. `spiral` and `attractor` multiply weight by
   `min(1, dots / 34560)`; do the same for any density plot that will be embedded.

## What worked, per experiment

| app | technique | verdict |
| --- | --- | --- |
| `fluid` | stable fluids, two dyes, half-blocks | Excellent. Second dye mixed toward `accent2` gives the two-tone look for free. |
| `ink` | same solver, open left/right walls, block letters as obstacles | The strongest hero candidate. Streams bend around the name and shed a wake. The wake goes muddy where both dyes mix. |
| `smoke` | buoyancy force from the heat channel, separate soot | Convincing flame at 3 ms/frame. Needs vorticity ≥ 15 or it looks like a blob. |
| `reaction` | Gray-Scott, 10 steps/frame, wrap-around | Beautiful and cheap. Presets differ only in two numbers. Takes ~8 s to develop from seed. |
| `galaxy` | restricted N-body: 2 massive cores, massless stars | Tidal tails appear around t≈17 s at the default pericentre of 4.5. Below ~3 the discs shred into noise. |
| `spiral` | elliptical orbits rotated by radius + brightness boost in a rotating log-spiral pattern | Orbit crowding alone gave arms too faint to read; the arm-crossing glow is what makes them visible. |
| `nbody` | direct-sum gravity, leapfrog, 600 bodies | Works (180k pairs/step in 1.8 ms) but reads as streaks rather than a cluster. The weakest of the gravity set. |
| `boids` | spatial hash, 400 birds, short trails | Clear flocking; pointer as predator is fun. |
| `attractor` | Clifford / de Jong density accumulation | Good still-art source. Parameter drift keeps it alive; heavy dithering erases the faint structure, keep it ≤ 0.5. |
| `blackhole` | per-pixel geodesic ray march, 70 steps | The lensed far side of the disc shows up correctly. Most expensive app at 12.7 ms. |
| `globe` | sphere + noise sampled in the planet frame, terminator, city lights | Works. Noise must be sampled on the 3D point, not on lat/long, or a seam appears. |
| `solid` | SDF ray march → glyph ramp | Works once ambient light is ≥ 0.25; at 0.1 the shadow side disappears into the background. |
| `type` | scramble / typewriter / glitch / ticker / counters | All are pure functions of progress, so they port straight to DOM text. |
| `site` | four pages, `Embed` panels, nav | The proof that a whole site works inside the grid. |
| `wordmark` | particles on damped springs to points inside block lettering; springs release on a timer | Strong hero: the name assembles from scatter, dissolves into streams, re-forms. Lettering is scaled in dots, not cells, so any word fills the width. |
| `flow` | particles advected by the curl of a noise stream function | Uniform brightness gave a solid wash; weighting each dot by speed² is what makes ribbons appear. |
| `wave` | world-fixed point lattice in perspective, layered sine + noise heights | Needed a high camera with the horizon above the frame; a low camera leaves the near field nearly empty. |
| `ridge` | profile lines drawn near-to-far with a per-column horizon buffer | Worked first try and reads instantly. The sun is masked by the same horizon buffer. |
| `aurora` | wavy base line per curtain, fine vertical rays, slow falloff up and sharp falloff down | Soft and calm; the only one of the set that is gradient-heavy rather than flat. |
| `topo` | contour where a pixel's height band differs from its right/lower neighbour | Clean at ≤ 12 levels; more than that and steep slopes turn into solid grey. |
| `blobs` | metaball field thresholded into flat bands plus a checker halftone edge | The closest to the flat, loud print look. Very cheap (0.4 ms). |

## Things that did not work

- **Linear density on braille** (white blobs) and **undithered braille** (flat
  fill). See above.
- **Kinematic density waves alone** for spiral arms: physically cute, visually
  too subtle at this resolution.
- **A closed box for the wind tunnel.** With solid walls the pressure solve
  cancels any through-flow. `Fluid({ open: true })` switches the left/right
  walls to inflow/outflow (zero pressure at the boundary).
- **Close galactic passes** (pericentre < 3): stars scatter across the whole
  view and the picture never recovers.
- **Two braille layers in the same cells.** A braille cell has one colour, so a
  second `Dots` layer replaces the first cell by cell instead of blending. Draw
  the sparse layer first and the dense one last (`wordmark`), or accept it (`flow`).
- **Reusing one tuning at every size.** Anything density-based needs the area
  scaling mentioned above.

## Cost

`node tools/bench.js`, simulation + draw at 160×45 (a large browser window),
Node 24 on this machine. Presentation is not included; the canvas host only
repaints changed cells.

| app | ms/frame | share of a 30 fps frame |
| --- | --- | --- |
| blackhole | 12.7 | 38% |
| attractor (200k points) | 8.7 | 26% |
| fluid / ink / smoke / solid / site | 3.0–3.3 | ~10% |
| spiral / nbody / reaction / galaxy | 1.5–1.9 | ~5% |
| flow | 2.0 | 6% |
| ridge / topo / aurora | 0.9–1.3 | ~3% |
| globe / warp / poster / boids / life / wordmark / wave / blobs | 0.4–0.7 | ≤ 2% |
| type / console | 0.1 | ~0% |

Everything fits a 30 fps budget on the main thread with room to spare. Several
panels on one page (as in `site`) is fine. `blackhole` is the only one to be
careful with: lower `quality` or `fontSize` up, or run it at 15–20 fps.

## Building a personal website in this style

Two prototypes exist, and they represent the two possible architectures.

**A. Everything in the grid** — `apps/site.js`. The whole site is one canvas.
Looks the most uncompromising, and page transitions, scramble and glitch come
free. The cost is that text is pixels: no selection, no search, no screen
reader, no SEO, no native links, and awkward on phones.

**B. Hybrid** — `site/index.html`, served at `/site/`. Text, nav and links are
real HTML styled to match (monospace, uppercase, inverse blocks, theme colours
as CSS variables). Simulations are `<canvas>` elements driven by `mount()`.

Recommendation: **B for the real site**, with A's tricks applied to it. It
keeps what makes a website a website and loses almost nothing visually. The
pieces that make B work:

- `mount(canvas, app, opts)` in `src/web/mount.js` turns any canvas into a live
  panel. The canvas is sized by CSS and the grid adapts.
- `pointer: window` lets a background canvas react to the cursor while sitting
  underneath the page content.
- Panels pause when scrolled off-screen or when the tab is hidden, and with
  `prefers-reduced-motion` they pre-run a few seconds and hold a still frame.
- `<canvas data-app="spiral">` + an `IntersectionObserver` gives lazy loading:
  a sim's module is only fetched when its card nears the viewport.
- One `setTheme(name)` writes the theme's colours into CSS variables and into
  every mounted canvas, so page and sims never disagree.
- `scramble()` and friends are plain string functions and can write into DOM
  text nodes directly.
- No build step is required: the browser imports `/src/*.js` as ES modules, so
  the site can be static files on any host. An import map maps `phosphor` to
  `src/index.js`.
- `phosphor render <app> --svg` (or `surface.toSVG()`) exports a crisp static
  frame for no-JS fallbacks, social cards and print.

`site/index.html` now has a row of buttons under the hero that swaps the
background program (also `/site/?hero=wordmark`), so each can be auditioned in
place. `ink` and `wordmark` draw the name themselves; for the rest the HTML
`<h1>` is shown over the canvas.

Hero options, best first:

1. `ink` with your name as the obstacle — the name is literally part of the
   simulation. Add `fade` ≥ 0.2 if the wake gets too busy behind body text.
2. `galaxy` or `spiral` full-bleed behind a plain HTML heading — calmer, and
   the dots leave text readable without any dimming.
3. `wordmark` for a name that reacts to the cursor; `ridge`, `wave` or `aurora`
   behind a large HTML heading; `topo` when the text must stay the focus.
4. `reaction` as a slow texture — attractive, but high contrast; dim it (draw
   with `mix(bg, ramp(t), 0.4)`) before putting text on top.

Design notes for the look itself:

- Limit each view to a background, one accent, and one secondary accent. The
  five themes are all built that way and switching between them is one call.
- Inverse blocks (accent background, dark text) for labels and active states do
  most of the work of making HTML match the canvases.
- Set spacing in multiples of the glyph cell (9 px wide at a 15 px font) so DOM
  and canvas content line up.
- Small "instrument" details sell it: counters, tick marks, a status line,
  coordinates. Keep them real (actual frame counts, actual star counts).

## Open questions / next experiments

- Look at the lower sections of `site/index.html`, and at a phone-sized viewport, and fix what's off.
- A bundler-free single-file build for dropping one sim onto an existing page.
- Move heavy sims to a Web Worker (or WebGL for `blackhole`) for phones.
- Text input and scroll regions, which a blog index inside the grid would need.
- Image → glyph conversion (portrait / project screenshots in the same style).
- Barnes-Hut tree for `nbody`, to reach 10k+ mutually gravitating bodies.
