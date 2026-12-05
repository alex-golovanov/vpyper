import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

from main import optimize, SVG


class PreviewTest(unittest.TestCase):
    def test_preview_follows_the_export_with_lines_and_layer_changes(self):
        drawing = Path(__file__).with_name("mixed.svg").read_bytes()
        result = optimize(drawing)
        exported = ET.fromstring(result["optimizedSvg"])
        groups = exported.findall(SVG + "g")
        order = [shape.tag[len(SVG):] for group in groups for shape in group]
        self.assertEqual(order, ["polyline", "polygon", "line", "line"])
        paths = result["paths"]
        self.assertEqual([p["layer"] for p in paths], ["layer1"] * 3 + ["layer2"])
        self.assertEqual([len(p["points"]) for p in paths], [3, 4, 2, 2])
        self.assertEqual(paths[1]["points"][0], paths[1]["points"][-1])
        for path, shape in zip(paths[2:], [groups[0][-1], groups[1][0]]):
            self.assertEqual(path["points"], [(float(shape.get(x)), float(shape.get(y)))
                                               for x, y in (("x1", "y1"), ("x2", "y2"))])
        self.assertEqual(result["meta"]["viewBox"], exported.get("viewBox"))
        self.assertLess(result["meta"]["travel"], result["meta"]["originalTravel"])

    def test_connected_segments_merge_into_one_stroke(self):
        drawing = (
            b'<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="30mm" viewBox="0 0 60 30">'
            b'<g id="pen1" stroke="#15443b" fill="none" stroke-width="0.5">'
            b'<line x1="5" y1="5" x2="20" y2="5"/>'
            b'<line x1="20" y1="5" x2="20" y2="18"/>'
            b'<line x1="40" y1="20" x2="55" y2="20"/>'
            b'</g></svg>'
        )
        result = optimize(drawing)
        self.assertEqual(len(result["paths"]), 2)
        merged = max(result["paths"], key=lambda p: len(p["points"]))
        points = merged["points"]
        # linemerge keeps the shared junction point twice; collapse it.
        corners = [p for i, p in enumerate(points) if i == 0 or p != points[i - 1]]
        if corners[0][0] > corners[-1][0]:
            corners = corners[::-1]
        self.assertEqual(len(corners), 3)
        scale = 96 / 25.4  # vpype exports in 96dpi px
        for got, (x, y) in zip(corners, [(5, 5), (20, 5), (20, 18)]):
            self.assertAlmostEqual(got[0], x * scale, places=2)
            self.assertAlmostEqual(got[1], y * scale, places=2)

    def test_merge_flag_off_keeps_the_line_by_line_pipeline(self):
        drawing = (
            b'<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="30mm" viewBox="0 0 60 30">'
            b'<g id="pen1" stroke="#15443b" fill="none" stroke-width="0.5">'
            b'<line x1="5" y1="5" x2="20" y2="5"/>'
            b'<line x1="20" y1="5" x2="20" y2="18"/>'
            b'<line x1="40" y1="20" x2="55" y2="20"/>'
            b'</g></svg>'
        )
        result = optimize(drawing, merge=False)
        self.assertEqual(len(result["paths"]), 3)
