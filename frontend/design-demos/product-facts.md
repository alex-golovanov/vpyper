# Blog integration findings

Inspected the local Cube Atlas, Snake Fold and AXGV checkouts on 2 December 2026.

| Source | Relevant implementation |
| --- | --- |
| cube-solver/package.json, scripts/ui, public/theme.css, public/embed.js, README.md | Bun builds and serves TypeScript. Biome checks it. Three.js renders the cube. Adapted shadcn/ui controls are rendered to static HTML during the build. The output uses relative asset URLs. An iframe can inherit the host theme, and an optional helper forwards theme changes across origins. |
| snake-fold/package.json, design-demos/theme.ts, README.md | Bun builds static TypeScript and Three.js assets. Biome checks them. The player reads the same-origin parent theme before paint and observes changes. A preset and step can be addressed in the URL. |
| AXGV package.json, design/puzzle-tools branch, design-demos/puzzles/README.md and vite.config.ts | The journal uses Vike, Vite, React and Bun. A design-only middleware serves the built puzzle assets on loopback. Its routes are outside the production config. |
| Vpyper frontend/src/useDrawing.ts, frontend/src/PlotCanvas.tsx and python-service/main.py | A React canvas draws distance-indexed strokes. A local FastAPI endpoint executes vpype and returns the optimized SVG and route data. Both bundled examples and uploads currently use this endpoint. |

The review pages have relative asset URLs and support the blog’s same-origin theme on first paint and subsequent changes. A public tool will also need an optimizer endpoint reachable from the host. A static article edition could ship precomputed route data for the bundled examples. User uploads would still need processing. Both approaches can keep the existing canvas player. The local review uses the existing FastAPI service.

Source artwork is in frontend/assets. frontend/scripts/draw-examples.ts regenerates the cube, rosette and contour drawings. Every display thumbnail comes from the source SVG. The stroke counts measured through the live app are 27, 1 and 31 respectively; the cube draws each tile as one continuous stroke whose connectors lie on the tile outline.
