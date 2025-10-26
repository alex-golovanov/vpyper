# Vpype Linesort Service

This small FastAPI application exposes `/optimize`, which accepts an SVG upload, runs `vpype linesort`, and returns the optimized path order and lengths as JSON.

## Getting started

```bash
cd python-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 5005
```

Send the raw SVG content in the request body with `Content-Type: image/svg+xml`. The Hono proxy already does this when relaying uploads from the frontend.

You need `vpype` installed and available on your `PATH`. Install it with `pip install vpype` or follow the [vpype docs](https://vpype.readthedocs.io).

## API

- `POST /optimize`: multipart form-field named `file` (`image/svg+xml`). Returns:

```json
{
  "meta": {
    "paths": 8,
    "totalLength": 321.4,
    "source": "vpype",
    "viewBox": "0 0 400 400",
    "bounds": { "minX": 0, "maxX": 400, "minY": 0, "maxY": 400 }
  },
  "paths": [
    {
      "id": 0,
      "d": "M0,0 L10,10",
      "length": 14.14,
      "bbox": [0, 10, 0, 10]
    },
    {
      "id": 1,
      "d": "M10,10 L20,8",
      "length": 10.2,
      "bbox": [10, 20, 8, 10]
    }
  ]
}
```

- `GET /health`: basic health probe.
