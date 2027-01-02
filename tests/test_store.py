"""Run with python -m unittest discover -s tests, no HA installation needed."""

from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from datetime import date
import json
from pathlib import Path
import sys
import tempfile
import types
import unittest

BASE = Path(__file__).resolve().parents[1]
COMP = BASE / "custom_components" / "ourmeals"
pkg = types.ModuleType("test_core")
pkg.__path__ = [str(COMP)]
sys.modules["test_core"] = pkg

from test_core.model import Invalid
from test_core.storage import Store

TODAY = date(2026, 3, 4)


class StoreTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.store = Store(Path(tmp.name) / "meals.sqlite3")
        self.v = self.store.request({"action": "view"}, TODAY, (["Ada", "Bo", "Cy"], True))
        self.a, self.b, self.c = [p["id"] for p in self.v["people"]]
        self.slot = self.v["slots"][-1]["id"]

    def call(self, action, **opts):
        self.v = self.store.request(dict(action=action, revision=self.v["revision"], **opts), TODAY)
        return self.v

    def save(self, **kw):
        item = dict(date="2026-03-04", name="Spaghetti Bolognese", slot=self.slot,
                    status="planned", votes={self.a: None, self.b: None})
        return self.call("save", **(item | kw))

    def export(self):
        return self.store.request({"action": "export"}, TODAY)

    def test_picker_weights_follow_household_settings(self):
        self.save(name="Soup", status="eaten", votes={self.a: 5, self.b: 3})
        self.call("add_dishes", names=["Pizza"])
        soup, pizza = [d["id"] for d in self.v["dishes"]]
        self.assertAlmostEqual(self.v["weights"][soup], 60 * (4/5)**2)
        self.assertAlmostEqual(self.v["weights"][pizza], 60 * (3/5)**2 + 40)
        self.call("settings", slots=self.v["slots"], people=self.v["people"],
                  rules=dict(taste=100, variety=0, pause=7))
        self.assertGreater(self.v["weights"][soup], self.v["weights"][pizza])
        self.assertNotIn("weights", self.export())

    def test_split_dinner_and_dessert(self):
        self.save(status="eaten", votes={self.a: 5, self.b: None})
        self.save(name="Butter noodles", status="eaten", votes={self.c: 4})
        self.save(name="Fruit", status="eaten", votes={self.a: 4, self.c: 5})
        x, y, z = self.v["meals"]
        self.assertEqual(self.v["stats"][x["dish"]]["average"], 5)
        self.assertEqual(self.v["stats"][y["dish"]]["average"], 4)
        self.assertEqual(self.v["stats"][z["dish"]]["average"], 4.5)
        self.assertNotIn(self.c, x["votes"])
        self.assertEqual(self.v["stats"][x["dish"]]["people"][self.b]["rated"], 0)

    def test_edited_stars_do_not_increment_count(self):
        self.save()
        m = self.v["meals"][0]
        self.assertEqual(self.v["stats"][m["dish"]]["count"], 0)
        for stars in (1, 4, 5):
            self.save(id=m["id"], status="eaten", votes={self.a: stars})
        self.assertEqual(self.v["stats"][m["dish"]]["count"], 1)
        self.assertEqual(self.v["stats"][m["dish"]]["average"], 5)
        self.save(id=m["id"], status="cancelled")
        self.assertEqual(self.v["stats"][m["dish"]]["count"], 0)

    def test_equal_person_weight_and_normalization(self):
        self.save(status="eaten", votes={self.a: 5, self.b: 1})
        self.save(date="2026-03-03", name="  SPAGHETTI   bolognese  ",
                  status="eaten", votes={self.a: 5})
        self.assertEqual(len(self.v["dishes"]), 1)
        self.assertEqual(next(iter(self.v["stats"].values()))["average"], 3)
        with self.assertRaises(Invalid):
            self.save()

    def test_invalid_is_atomic(self):
        self.save()
        before = self.export()
        for bad in [{self.a: 0}, {self.b: 6}, {self.a: True}, {}, {"x": 4}]:
            with self.assertRaises(Invalid):
                self.save(name="Invalid", status="eaten", votes=bad)
        with self.assertRaises(Invalid):
            self.save(date="2026-03-05", status="eaten")
        self.assertEqual(self.export(), before)

    def test_roundtrip_and_reject_bad_import(self):
        self.save()
        backup = json.loads(json.dumps(self.export()))
        self.save(name="Soup")
        self.call("import", backup=backup)
        self.assertEqual(self.export(), backup)
        bad = deepcopy(backup)
        bad["people"].pop(0)
        with self.assertRaises(Invalid):
            self.call("import", backup=bad)
        self.assertEqual(self.export(), backup)
        self.assertEqual(Store(self.store.path).request({"action": "export"}, TODAY), backup)

    def test_move_between_weeks(self):
        self.save()
        key = self.v["meals"][0]["id"]
        self.save(id=key, date="2026-03-12")
        self.assertFalse(self.v["meals"])
        self.call("view", week="2026-03-12")
        self.assertEqual(self.v["week"], "2026-03-09")
        self.assertEqual(self.v["meals"][0]["id"], key)

    def test_concurrent_edits(self):
        def write(name):
            try:
                self.store.request(dict(action="save", revision=1, name=name,
                                        slot=self.slot, date=str(TODAY), status="planned",
                                        votes={self.a: None}), TODAY)
                return "ok"
            except Invalid as exc:
                return str(exc)
        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertCountEqual(pool.map(write, ["A", "B"]), ["ok", "conflict"])
        self.assertEqual(len(self.export()["meals"]), 1)

    def test_slot_rules(self):
        slots = self.v["slots"]
        slots[-1].update(rate=False, people=[self.c], name="Supper")
        self.call("settings", people=self.v["people"], slots=slots, rules=self.v["rules"])
        with self.assertRaises(Invalid):
            self.save(status="eaten", votes={self.a: 4})
        with self.assertRaises(Invalid):
            self.save(slot=slots[1]["id"])
        self.save(status="eaten", votes={self.c: None})
        self.assertIsNone(next(iter(self.v["stats"].values()))["average"])

    def test_suggest_preserves_existing_and_respects_pause(self):
        self.save(date="2026-02-01", name="Chili", status="eaten")
        self.save(date="2026-03-01", name="Soup", status="eaten")
        self.save()
        original = self.export()
        picks = self.store.request({"action": "suggest", "revision": self.v["revision"]}, TODAY)
        self.assertEqual(self.export(), original)
        self.assertEqual(len(picks), 2)
        self.assertEqual(picks[1]["date"], "2026-03-08")
        self.assertEqual(picks[0]["date"], "2026-03-05")
        self.assertEqual(picks[0]["dish"], self.v["dishes"][0]["id"])
        self.call("accept", items=picks)
        self.assertEqual(len(self.v["meals"]), 3)
        with self.assertRaises(Invalid):
            self.call("accept", items=picks)

    def test_bulk_dishes_are_not_meals(self):
        names = ["  Spaghetti    Bolognese ", "spaghetti BOLOGNESE", "Risotto"]
        self.call("add_dishes", names=names)
        self.assertEqual(self.v["report"], dict(added=2, duplicate=1, archived=0))
        self.assertEqual(self.v["meals"], [])
        self.assertTrue(all(not r["count"] for r in self.v["stats"].values()))
        before = self.v["revision"]
        self.call("add_dishes", names=names)
        self.assertEqual(self.v["revision"], before)
        self.assertEqual(self.v["report"]["duplicate"], 3)

    def test_legacy_history_survives_rename_archive_and_roundtrip(self):
        self.save(status="eaten", votes={self.a: 5, self.b: 3})
        original = self.export()
        dish = original["dishes"][0]
        self.assertEqual(set(dish), {"id", "name"})
        self.call("import", backup=original)
        self.call("rename_dish", id=dish["id"], name="Pasta")
        self.call("archive_dish", id=dish["id"], archived=True)
        self.call("add_dishes", names=["PASTA"])
        self.assertEqual(self.v["report"]["archived"], 1)
        self.call("import", backup=self.export())
        self.assertEqual(self.export()["meals"], original["meals"])
        self.assertEqual(self.v["stats"][dish["id"]]["average"], 4)
        self.assertEqual(self.v["dishes"][0]["name"], "Pasta")
        self.assertTrue(self.v["dishes"][0]["archived"])
        self.call("archive_dish", id=dish["id"], archived=False)
        self.assertFalse(self.v["dishes"][0]["archived"])

    def test_archived_dish_cannot_be_planned_but_existing_plan_can_be_rated(self):
        self.save(name="Soup")
        item = self.v["meals"][0]
        self.call("archive_dish", id=item["dish"], archived=True)
        self.save(id=item["id"], name="Soup", status="eaten", votes={self.a: 4})
        with self.assertRaisesRegex(Invalid, "archived"):
            self.save(name="soup", date="2026-03-05")
        def proposals():
            return self.store.request(dict(action="suggest", week="2026-03-23",
                                           revision=self.v["revision"]), TODAY)
        self.assertEqual(proposals(), [])
        self.call("archive_dish", id=item["dish"], archived=False)
        self.assertEqual(proposals()[0]["dish"], item["dish"])

    def test_library_edits_atomic(self):
        self.call("add_dishes", names=["Pizza", "Ramen"])
        old = self.export()
        for bad in (["Soup", "x"*101], [], ["Soup", " "], "test", ["x"]*1001):
            with self.assertRaises(Invalid):
                self.call("add_dishes", names=bad)
        key = self.v["dishes"][1]["id"]
        with self.assertRaisesRegex(Invalid, "duplicate"):
            self.call("rename_dish", id=key, name="PIZZA")
        with self.assertRaises(Invalid):
            self.call("archive_dish", id=key, archived="false")
        self.assertEqual(self.export(), old)

    def test_brand(self):
        for name in ("icon", "logo"):
            for suffix, size in (("", 256), ("@2x", 512)):
                png = (COMP / "brand" / f"{name}{suffix}.png").read_bytes()
                self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual(png[16:24], size.to_bytes(4, "big") * 2)

    def test_metadata(self):
        translations = [json.loads(p.read_text()) for p in (COMP / "translations").glob("*.json")]
        self.assertEqual(len(translations), 2)
        self.assertEqual(json.loads((COMP / "manifest.json").read_text())["domain"], "ourmeals")
        self.assertIn(json.loads((COMP / "strings.json").read_text()), translations)
