# Plot optimization service

Run `python -m uvicorn main:app --host 127.0.0.1 --port 5005` from this directory in an environment containing the packages in `requirements.txt`. The process also needs the vpype CLI on PATH. The [project instructions](../README.md) include a launcher for the complete workspace.

`POST /optimize` and `POST /api/optimize` accept an SVG as a raw body or a multipart upload with field `file`. The service reads the SVG with vpype, records the original stroke order, runs layer-wise `linesort`, and exports the resulting SVG.

The response contains the exact export as `optimizedSvg`, ordered `paths` with points, layer IDs, lengths, bounds and SVG path data, plus document `meta` with the viewBox, layer pens, drawing distance and before/after travel. Lengths use vpype document units (96 per inch). Travel includes moves between consecutive strokes in export order. Empty or unsupported geometry returns an error. `GET /health` reports service availability.
