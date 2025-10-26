## Plotter Pre-Flight Visualizer

Interactive proof-of-concept showing how `vpype linesort` minimizes pen travel. It consists of:

1. **Python optimization service (`python-service/`)** — FastAPI endpoint that runs `vpype linesort` on uploaded SVGs and converts the optimized `path` order/lengths into JSON.
2. **Hono API (`api/`)** — Thin Node.js proxy that exposes `/api/optimize` to the frontend and shields it from Python-specific details.
3. **React frontend (`frontend/`)** — Vite + TS UI that uploads SVG files, triggers optimization, and animates the stroke order by tweaking `strokeDashoffset` with staggered delays.

### Prerequisites

- Python 3.10+, Node.js 18+, npm.
- `vpype` installed and available on `PATH` (`pip install vpype`).

### Running everything locally

#### 1. Python service (port 5005)

```bash
cd python-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 5005
```

#### 2. Hono API (port 8787)

```bash
cd api
cp .env.example .env    # optional; defaults target http://127.0.0.1:5005
npm install
npm run dev
```

#### 3. React frontend (port 5173)

```bash
cd frontend
cp .env.example .env    # optional; defaults base URL http://localhost:8787
npm install
npm run dev
```

Then visit `http://localhost:5173`, upload an SVG, and watch each optimized stroke draw in sequence with staggered `stroke-dashoffset` animations that illustrate the reduced travel path calculated by `vpype`.

### Notes

- The Python service returns viewBox/bounds metadata so the frontend can scale previews without the source SVG container.
- `/api/demo-sequence` in the Hono API provides a fallback demo path list so you can showcase the UI without `vpype`.
- The frontend uses `VITE_API_BASE` to support remote deployments or tunneling setups; leave it empty to hit the same origin.
