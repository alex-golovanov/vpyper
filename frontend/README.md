# Frontend (React + Vite)

Client for the Plotter Pre-flight Visualizer. It uploads SVGs, calls the Hono API’s `/api/optimize` route, and animates the optimized stroke sequence returned by the Python `vpype` service.

## Setup

```bash
npm install
cp .env.example .env   # optional, defaults to http://localhost:8787
npm run dev
```

The only environment variable used is `VITE_API_BASE`, which lets you point the UI at a remote API instead of the local default.

## Key files

- `src/App.tsx` – Upload workflow, status messaging, and SVG animation (staggered `stroke-dashoffset`).
- `src/App.css` – Neon control panel styling and path animation.
- `src/index.css` – Global background/typography.
