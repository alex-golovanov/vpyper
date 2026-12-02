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
