import logging
import math
import subprocess
import tempfile
from pathlib import Path
from xml.etree import ElementTree as ET

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

app = FastAPI(title="Vpyper plot preview")
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)
SVG = "{http://www.w3.org/2000/svg}"
LAYER_NAME = "{http://www.inkscape.org/namespaces/inkscape}label"


def exported_points(element):
    """vpype's SVG writer emits absolute, flattened linework in document order."""
    if element.tag == SVG + "line":
        return [(float(element.get(x, 0)), float(element.get(y, 0)))
                for x, y in (("x1", "y1"), ("x2", "y2"))]
    if element.tag in (SVG + "polygon", SVG + "polyline"):
        values = list(map(float, element.attrib["points"].replace(",", " ").split()))
        points = list(zip(values[::2], values[1::2]))
        if element.tag == SVG + "polygon" and points:
            points.append(points[0])
        return points
    return []


def strokes(root):
    for group in root.findall(SVG + "g"):
        for element in group:
            points = exported_points(element)
            if len(points) > 1:
                yield group, points


def travel_distance(root):
    distance = 0.0
    previous = None
    for _, points in strokes(root):
        if previous is not None:
            distance += math.dist(previous, points[0])
        previous = points[-1]
    return distance


def optimize(svg_bytes, merge=True):
    try:
        # Validate before sending malformed documents to the CLI.
        root = ET.fromstring(svg_bytes)
        if root.tag not in (SVG + "svg", "svg"):
            raise ValueError()
    except (ET.ParseError, ValueError):
        raise HTTPException(400, "Choose a valid SVG drawing.")

    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        (folder / "input.svg").write_bytes(svg_bytes)
        try:
            subprocess.run(
                ["vpype", "read", "input.svg", "write", "original.svg"]
                + (["linemerge"] if merge else [])
                + ["linesort", "write", "optimized.svg"],
                cwd=folder, capture_output=True, check=True, timeout=90,
            )
        except FileNotFoundError:
            raise HTTPException(503, "The vpype executable is unavailable.")
        except subprocess.TimeoutExpired:
            raise HTTPException(504, "This drawing took too long to optimize.")
        except subprocess.CalledProcessError as exc:
            logging.warning("vpype rejected SVG: %s", exc.stderr[-1000:])
            raise HTTPException(422, "vpype could not read the geometry in this SVG.")
        result = folder / "optimized.svg"
        if not result.is_file() or not result.stat().st_size:
            raise HTTPException(422, "No drawable strokes were found in this SVG.")
        svg_text = result.read_bytes().decode("utf-8")
        original = ET.parse(folder / "original.svg").getroot()

    root = ET.fromstring(svg_text)
    paths = []
    layers = {}
    for group, points in strokes(root):
        layer = group.attrib["id"]
        layers[layer] = {
            "id": layer, "name": group.get(LAYER_NAME, layer),
            "color": group.get("stroke", "#202422"),
            "width": float(group.get("stroke-width", 1)),
            "opacity": float(group.get("stroke-opacity", 1)),
        }
        xs, ys = zip(*points)
        paths.append({
            "id": len(paths), "layer": layer, "points": points,
            "d": "M" + " L".join(f"{x},{y}" for x, y in points),
            "length": sum(math.dist(a, b) for a, b in zip(points, points[1:])),
            "bbox": [min(xs), max(xs), min(ys), max(ys)],
        })
    if not paths or not any(p["length"] for p in paths):
        raise HTTPException(422, "No drawable strokes were found in this SVG.")
    boxes = list(zip(*(p["bbox"] for p in paths)))
    return {
        "paths": paths, "optimizedSvg": svg_text,
        "meta": {
            "source": "vpype", "paths": len(paths), "layers": list(layers.values()),
            "viewBox": root.attrib["viewBox"],
            "bounds": dict(minX=min(boxes[0]), maxX=max(boxes[1]),
                           minY=min(boxes[2]), maxY=max(boxes[3])),
            "totalLength": sum(p["length"] for p in paths),
            "originalTravel": travel_distance(original), "travel": travel_distance(root),
        },
    }


@app.post("/optimize")
@app.post("/api/optimize")
async def optimize_svg(request: Request):
    content_type = request.headers.get("content-type", "").split(";")[0]
    if content_type.startswith("multipart/"):
        async with request.form() as form:
            upload = form.get("file") or next(
                (v for v in form.values() if hasattr(v, "filename")), None
            )
            if not hasattr(upload, "read"):
                raise HTTPException(400, "Choose an SVG file to preview.")
            data = await upload.read()
    else:
        if content_type not in ("", "image/svg+xml", "application/svg+xml",
                                "application/xml", "text/xml", "text/plain"):
            raise HTTPException(400, "Choose an SVG file to preview.")
        data = await request.body()
    if not data.strip():
        raise HTTPException(400, "The SVG file is empty.")
    merge = request.query_params.get("merge", "1") != "0"
    return await run_in_threadpool(optimize, data, merge)


@app.get("/health")
async def health():
    return {"status": "ok"}


# The built local workspace and its upload endpoint share one loopback origin.
frontend = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if frontend.is_dir():
    app.mount("/", StaticFiles(directory=frontend, html=True), name="workspace")
