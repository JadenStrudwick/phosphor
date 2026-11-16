# PHOSPHOR

[![test](https://github.com/JadenStrudwick/phosphor/actions/workflows/test.yml/badge.svg)](https://github.com/JadenStrudwick/phosphor/actions/workflows/test.yml)
[![licence: GPL-2.0-only](https://img.shields.io/badge/licence-GPL--2.0--only-blue.svg)](LICENSE)

![The fluid app running in the browser host](docs/gallery/browser-fluid.png)

A pluggable glyph-grid runtime: write a small JS module, get a simulation,
animation, piece of art or interactive micro app rendered in loud flat-colour
ASCII. One app file runs in four places:

| host | command |
| --- | --- |
| terminal (truecolor, mouse) | `node bin/phosphor.js [app]` |
| browser (canvas, hot reload) | `node bin/phosphor.js serve` → http://localhost:4173/#app |
| headless (text / ANSI frame) | `node bin/phosphor.js render <app> --seconds 3` |
| MCP server (stdio) | `node bin/phosphor.js mcp` |

No dependencies, no build step. Node 18+.

## Included apps

Fluid family
- `fluid` — stable-fluids solver with two dyes; drag to stir
- `ink` — wind tunnel flowing around block lettering (hero banner candidate)
- `smoke` — buoyant flame and soot
- `reaction` — Gray-Scott reaction-diffusion

Gravity and particles
- `galaxy` — two disc galaxies in a tidal encounter; drag to orbit
- `spiral` — grand-design spiral galaxy
- `nbody` — direct-sum mutual gravity
- `boids` — flocking; the pointer is a predator
- `attractor` — strange-attractor density plots

Ray-traced and shaded
- `blackhole` — accretion disc with gravitational lensing
- `globe` — procedural planet with day/night
- `solid` — raymarched distance-field solids
- `warp` — stateless shader-style animation

Backgrounds and heroes (written with a personal site in mind)
- `wordmark` — a word made of spring-bound particles that dissolves and re-forms
- `flow` — particle ribbons on a curl-noise field
- `wave` — a point lattice rolling in perspective
- `ridge` — terrain flyover in hidden-line profiles, with a striped sun
- `aurora` — curtains of light over a mountain silhouette
- `topo` — a shifting contour map with a survey reticle
- `blobs` — metaballs as flat colour bands

Interface and art
- `site` — a four-page personal site as one micro app, with live panels
- `type` — text effects: decrypt, typewriter, glitch, ticker, counters
- `console` — interactive widget panel
- `poster` — seeded single-frame art
- `life` — Conway's Life; drag to paint

`site/index.html` (served at http://localhost:4173/site/) is a real HTML page
in the same style with sims mounted on canvases; its hero has buttons to try
each background (or use `/site/?hero=wordmark`). What was learned building all
of this is in [docs/FINDINGS.md](docs/FINDINGS.md); previews are in
[docs/gallery/](docs/gallery/).

## Writing an app

`node bin/phosphor.js new myapp` scaffolds `apps/myapp.js`. An app is an object
with `draw(ctx, s)` and optional `init`, `update`, `key`, `params`. Declared
params get a control panel for free. Full reference: [docs/API.md](docs/API.md).

Shell keys: `space` hold · `r` reset · `t` theme · `h` hide chrome · `[ ]` select
param · `, .` adjust · `q` back/exit.

## MCP

```
claude mcp add phosphor -- node /absolute/path/to/phosphor/bin/phosphor.js mcp
```

Tools: `guide`, `list_apps`, `read_app`, `write_app`, `render_app`, `open_app`.
A model reads the guide, writes an app, gets back a rendered text frame (or the
stack trace), iterates, then hands you a URL. `write_app` runs the code it is
given on your machine, so only connect it to clients you trust.

## Layout

```
src/            core (browser + Node): surface, runtime, hud, ui, color, util
src/node/       terminal host, web server, MCP server, app registry
src/web/        browser host; mount.js puts an app on any <canvas>
src/sim/        reusable solvers (Fluid)
apps/           your apps (override with PHOSPHOR_APPS)
docs/API.md     app-authoring guide (also served by the MCP `guide` tool)
docs/FINDINGS.md  what works, costs, and website guidance
site/           hybrid HTML + canvas reference page
tools/          snap.js (PNG previews), bench.js, gallery.js
test/smoke.js   runs every app headless
```

## Tests

```
npm test
```

Runs every app headless for a few frames and checks the browser mount against
a stub DOM.

## Licence

Copyright (C) 2026 Jaden Strudwick.

Phosphor is free software under the GNU General Public License, version 2
only ([LICENSE](LICENSE)), the same licence as the Linux kernel. It comes with
no warranty.
