import json
import logging
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Dict, List

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from svgpathtools import parse_path
from xml.etree import ElementTree as ET


logger = logging.getLogger("vpype-service")
logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Vpype Linesort Service", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _parse_svg_paths(svg_content: bytes) -> Dict[str, Any]:
    """Extracts path data, lengths, and bounding box details from the SVG."""
    try:
        root = ET.fromstring(svg_content)
    except ET.ParseError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid SVG: {exc}") from exc

    # Support SVGs with namespaces and without
    ns_path = root.findall(".//{http://www.w3.org/2000/svg}path")
    plain_path = root.findall(".//path")
    paths = ns_path or plain_path

    # Also consider polygon and polyline elements (vpype may emit polygons)
    ns_polygon = root.findall(".//{http://www.w3.org/2000/svg}polygon")
    plain_polygon = root.findall(".//polygon")
    polygons = ns_polygon or plain_polygon

    ns_polyline = root.findall(".//{http://www.w3.org/2000/svg}polyline")
    plain_polyline = root.findall(".//polyline")
    polylines = ns_polyline or plain_polyline
    sequence: List[Dict[str, Any]] = []
    view_box = root.get("viewBox")

    min_x = float("inf")
    min_y = float("inf")
    max_x = float("-inf")
    max_y = float("-inf")

    # Build a unified list of elements to process in order: paths first, then polygons, then polylines
    elements: List[ET.Element] = []
    if paths:
        elements.extend(paths)
    if polygons:
        elements.extend(polygons)
    if polylines:
        elements.extend(polylines)

    for idx, element in enumerate(elements):
        tag = element.tag
        # strip namespace if present
        if isinstance(tag, str) and '}' in tag:
            tag_local = tag.split('}', 1)[1]
        else:
            tag_local = tag

        d_attr = None
        if tag_local == 'path':
            d_attr = element.get("d")
            if not d_attr:
                continue
        elif tag_local == 'polygon' or tag_local == 'polyline':
            points = element.get('points') or ''
            # normalize separators and split into coordinate tokens
            pts = [p for p in points.replace(',', ' ').split() if p]
            if len(pts) < 2:
                continue
            # group into pairs
            coords = []
            try:
                for i in range(0, len(pts), 2):
                    x = pts[i]
                    y = pts[i+1]
                    coords.append(f"{x},{y}")
            except IndexError:
                # malformed points string
                continue
            # build a path 'd' string: Move to first, Line to rest
            d_attr = 'M' + ' L'.join(coords)
            if tag_local == 'polygon':
                d_attr += ' Z'
        else:
            # unsupported element type
            continue
        length = None
        bbox = None
        try:
            parsed = parse_path(d_attr)
            length = float(parsed.length())
            bbox = parsed.bbox()  # xmin, xmax, ymin, ymax
            if bbox:
                min_x = min(min_x, bbox[0])
                max_x = max(max_x, bbox[1])
                min_y = min(min_y, bbox[2])
                max_y = max(max_y, bbox[3])
        except Exception:
            logger.exception("Failed to compute path length for element #%s (tag=%s)", idx, tag_local)

        sequence.append(
            {
                "id": idx,
                "d": d_attr,
                "length": length,
                "bbox": bbox,
            }
        )
    bounds = None
    if min_x != float("inf"):
        bounds = {"minX": min_x, "maxX": max_x, "minY": min_y, "maxY": max_y}
    return {"sequence": sequence, "viewBox": view_box, "bounds": bounds}


def _run_vpype_linesort(svg_bytes: bytes) -> bytes:
    """Runs `vpype linesort` on the provided SVG bytes."""
    with tempfile.TemporaryDirectory() as tmp_dir_str:
        tmp_dir = Path(tmp_dir_str)
        input_path = tmp_dir / "input.svg"
        output_path = tmp_dir / "output.svg"
        input_path.write_bytes(svg_bytes)

        cmd = ["vpype", "read", str(input_path), "linesort", "write", str(output_path)]
        logger.info("Executing command: %s", " ".join(cmd))
        try:
            subprocess.run(cmd, check=True, capture_output=True)
        except subprocess.CalledProcessError as exc:
            logger.error("vpype linesort failed: %s", exc.stderr.decode("utf-8", "ignore"))
            raise HTTPException(
                status_code=500,
                detail="vpype linesort failed. Ensure vpype is installed and accessible.",
            ) from exc

        if not output_path.exists():
            raise HTTPException(status_code=500, detail="vpype did not produce an output SVG.")
        return output_path.read_bytes()


@app.post("/optimize")
async def optimize_svg(request: Request) -> Dict[str, Any]:
    """Accepts raw SVG bytes or multipart file upload, runs vpype linesort, and returns the optimized path sequence."""
    content_type = request.headers.get("content-type", "")

    # Support both raw SVG body and multipart form uploads (field `file`).
    svg_bytes: bytes
    if content_type.startswith("multipart/"):
        form = await request.form()
        # Try common field name `file` first, otherwise pick the first UploadFile
        upload = None
        if "file" in form:
            upload = form.get("file")
        else:
            for v in form.values():
                # starlette UploadFile has a `filename` attribute
                if hasattr(v, "filename"):
                    upload = v
                    break

        if upload is None:
            raise HTTPException(status_code=400, detail="No file part found in multipart form.")

        try:
            svg_bytes = await upload.read()
        except Exception as exc:
            logger.exception("Failed to read uploaded file: %s", exc)
            raise HTTPException(status_code=400, detail="Could not read uploaded file.") from exc
    else:
        allowed = ("image/svg+xml", "application/svg+xml", "application/xml", "text/xml", "text/plain")
        if content_type and not any(item in content_type for item in allowed):
            raise HTTPException(status_code=400, detail="Content-Type must be image/svg+xml.")

        svg_bytes = await request.body()
        if not svg_bytes or not svg_bytes.strip():
            raise HTTPException(status_code=400, detail="Uploaded SVG body is empty.")

    try:
        optimized_bytes = _run_vpype_linesort(svg_bytes)
        parsed = _parse_svg_paths(optimized_bytes)
        optimized_sequence = parsed["sequence"]
        bounds = parsed["bounds"]
        view_box = parsed["viewBox"]
        source = "vpype"
    except HTTPException:
        raise
    except Exception:
        # If vpype fails for an unexpected reason, fall back to the original SVG
        logger.exception("Unexpected failure running vpype linesort. Falling back to raw input.")
        parsed = _parse_svg_paths(svg_bytes)
        optimized_sequence = parsed["sequence"]
        bounds = parsed["bounds"]
        view_box = parsed["viewBox"]
        source = "fallback"

    if not optimized_sequence:
        raise HTTPException(status_code=422, detail="No SVG paths were found.")

    total_length = sum(item["length"] for item in optimized_sequence if item["length"])
    payload = {
        "meta": {
            "paths": len(optimized_sequence),
            "totalLength": total_length,
            "source": source,
            "viewBox": view_box,
            "bounds": bounds,
        },
        "paths": optimized_sequence,
    }
    return payload


@app.get("/health")
async def health() -> Dict[str, str]:
    """Simple health check."""
    return {"status": "ok"}
