# Vpyper

Open an SVG, watch the optimized pen route, and scrub to any point before taking the file to your plotter. The worktable opens with the three-pen Woven cube. Pick one of five example drawings, open an SVG, or drop a file on the page.

## Run locally

The workspace uses Bun, a Python environment containing the existing dependencies in `python-service/requirements.txt`, and the `vpype` executable on PATH. The optimizer was verified with vpype 1.15.0. Restore the frontend dependencies from the existing npm lockfile if needed (`npm ci --ignore-scripts` in `frontend/`).

From the repository root, run:

```sh
./start-preview.sh
```

Open [the workspace](http://127.0.0.1:5005). The command builds the frontend and serves it with the Python API on loopback. Keep the process running while using the app. Set `PORT` to choose another port.

## Playback and export

- Drag the timeline in either direction to pause at a point on the route. Focus it and use the arrow keys for fine adjustments, or Home and End for the endpoints.
- Play resumes from the playhead. Space toggles playback outside form controls. The neighboring buttons jump to stroke starts. Speed changes retain the current position.
- The pale drawing guide shows the whole design. The dashed travel overlay shows where the pen moves while lifted. Both are preview-only. A moving dot tracks the pen through both types of motion.
- Preview time is normalized to 20 seconds at 1×. The travel comparison measures straight moves between successive exported strokes, including transitions between layers. It excludes travel to and from the machine’s home position and time for pen changes.
- The statistics band below the transport is a static versus scoreboard: continuous strokes on the left, the original line-by-line construction on the right, each with its estimated plot time (drawing at 30 mm/s plus travel at 60 mm/s plus one pen-lift cost per stroke), a lift-count pill and draw/travel pills. Columns are centered; the winning time and the saving pill in the middle are green. The technique switch and the adjustable pen-lift cost (default 2 s) live in the Drawing details sidebar; the segmented switch selects what the bed plays and Export writes. Both variants are optimized once and cached — the second in the background — so flipping is instant and keeps the playhead. For the Woven cube the techniques swap between the two bundled artworks; for any drawing they toggle the optimizer’s line merging (`?merge=0`).
- Export SVG saves the optimized document used for the preview, including its page size and pen layers. Load it in your plotter software. SVG backgrounds may become plotted outlines, as in the Desmos example.

## Embedded drawing player

Run `bun run --cwd frontend --bun build:embed` to create `frontend/dist/embed/`.
This build uses the bundled examples and needs no optimization service. Keep the
assets alongside `index.js` and include `style.css` inside the host’s shadow root.
The host build resolves React 19 and React DOM 19 and supplies Archivo Variable
and Recursive Variable.

Call `mount(container, { url, onSearch, onActions, onError })` with a fresh
container in the shadow root and a copy of the page URL. Use `onSearch` to
replace the current query. Bind the export button to the action's
`disabled` and `run` fields. Set `data-theme` on the container to override the
system theme. Call `destroy()` on the returned instance when leaving the page.
See the [entry point](frontend/src/embed.tsx) for the interface.

## Development

FastAPI serves raw and multipart uploads at `POST /optimize` and `POST /api/optimize`. For Vite hot reload, run the Python service on port 5005 and run `VITE_API_BASE='' bun run --bun dev` in `frontend/`. Vite proxies same-origin API requests to Python.

The Hono service in `api/` remains available for existing clients. To use it, run it on port 8787 and set `VITE_API_BASE=http://127.0.0.1:8787` for the frontend. The single-service launcher sets the API base to the same origin.

The example gallery includes three original pen studies. Open [Woven cube](http://127.0.0.1:5005/?example=woven-cube) for three-color hatching, [Guilloché rosette](http://127.0.0.1:5005/?example=guilloche-rosette) for a continuous stroke, and [Tidal contours](http://127.0.0.1:5005/?example=tidal-contours) for nested loops and two pen widths.

## AXGV layout review

With the workspace running, use `bun run --cwd frontend --bun build:design` to recreate the [three playable layouts](http://127.0.0.1:5005/design-demos/). The review uses the same optimizer, route and playback controls as the workspace. Its fonts and host-theme behavior follow the puzzle tools. See the [integration findings](frontend/design-demos/product-facts.md) for the public-site requirements.
