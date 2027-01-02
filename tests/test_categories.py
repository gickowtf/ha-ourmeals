"""Category management, upgrades, weekly counting and suggestion constraints."""

from copy import deepcopy
import json
import sqlite3
from tempfile import TemporaryDirectory
from pathlib import Path
import unittest

from test_store import Invalid, Store, TODAY


class Categories(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.store = Store(Path(tmp.name) / "week.sqlite3")
        self.v = self.store.request(dict(action="view"), TODAY, (["Ada"], True))
        self.who = self.v["people"][0]["id"]
        self.kita, self.lunch, self.dinner = [s["id"] for s in self.v["slots"]]
        self.a, self.b, self.c = [c["id"] for c in self.v["categories"][:3]]

    def call(self, action, **args):
        reply = self.store.request(dict(action=action, revision=self.v["revision"], **args), TODAY)
        if action not in ("suggest", "export"):
            self.v = reply
        return reply

    def dish(self, name, tags, **kwargs):
        self.call("add_dishes", names=[name])
        key = self.v["dishes"][-1]["id"]
        info = dict(categories=tags, slots=[], auto=True, minutes=30, cents=450,
                    recipe="https://example.org/recipe", notes="Double portion")
        self.call("dish_details", id=key, details=info | kwargs)
        return key

    def test_table_bulk_edit_is_atomic(self):
        a = self.dish("A", [self.a])
        b = self.dish("B", [self.b])
        self.plan("A", self.dinner, status="eaten")
        stats = self.v["stats"]
        args = dict(ids=[a, b], field="categories", key=self.c, value=True)
        self.call("dish_cells", **args)
        self.assertEqual([d["categories"] for d in self.v["dishes"]],
                         [[self.a, self.c], [self.b, self.c]])
        self.call("dish_cells", **dict(args, key=self.a, value=False))
        self.assertEqual(self.v["stats"], stats)
        self.assertEqual(self.v["dishes"][0]["categories"], [self.c])
        before = self.call("export")
        for bad in (dict(ids=[a, "missing"]), dict(ids=[a, a]), dict(field="minutes"),
                    dict(key="unknown"), dict(value=1), dict(ids=[a], field="id"),
                    dict(ids=[a], field="recipe", value="javascript:bad")):
            with self.assertRaises(Invalid):
                self.call("dish_cells", **dict(args, **bad))
        self.assertEqual(self.call("export"), before)

    def test_table_fields_and_rituals(self):
        key = self.dish("Soup", [])
        for field, value in (("auto", False), ("minutes", 45), ("cents", 0),
                             ("recipe", "https://example.com"), ("notes", "Fresh")):
            self.call("dish_cells", ids=[key], field=field, value=value)
            self.assertEqual(self.v["dishes"][0][field], value)
        self.call("dish_cells", ids=[key], field="slots", key=self.dinner, value=True)
        args = dict(ids=[key], field="rituals", key=self.dinner, day=7, value=True)
        self.call("dish_cells", **args)
        self.call("dish_cells", **args)
        self.assertEqual(len(self.v["meals"]), 1)
        self.assertEqual(self.v["dishes"][0]["rituals"][0]["since"], str(TODAY))
        with self.assertRaises(Invalid):
            self.call("dish_cells", **dict(args, key=self.kita))
        self.call("dish_cells", **dict(args, value=False))
        self.assertFalse(self.v["meals"])
        self.assertEqual(self.v["dishes"][0]["slots"], [self.dinner])
        self.assertFalse(self.v["dishes"][0]["auto"])

    def rule(self, category, kind="min", target=1, **kw):
        return dict(category=category, kind=kind, target=target,
                    slots=[], days=list(range(1, 8))) | kw

    def configure(self, *weekly):
        self.call("categories", categories=self.v["categories"],
                  weekly=list(weekly), sources=[self.kita])

    def plan(self, name, slot, when="2026-03-04", status="planned"):
        self.call("save", name=name, slot=slot, date=when, status=status,
                  votes={self.who: None})

    def test_v1_database_and_import(self):
        self.plan("Stew", self.dinner, status="eaten")
        legacy = self.call("export")
        for field in ("categories", "weekly", "sources"):
            legacy.pop(field)
        legacy["version"] = 1
        with sqlite3.connect(self.store.path) as db:
            db.execute("UPDATE household SET document = ?", (json.dumps(legacy),))
        self.v = self.store.request({"action":"view"}, TODAY, (["Other"], True))
        self.assertEqual(self.v["meals"], legacy["meals"])
        self.assertEqual(self.v["sources"], [self.kita])
        migrated = self.call("export")
        self.assertEqual(4, migrated["version"])
        self.assertEqual(migrated, Store(self.store.path).request(dict(action="export"), TODAY))
        self.call("import", backup=deepcopy(legacy))
        self.assertEqual(self.v["people"], legacy["people"])
        self.assertEqual(self.v["dishes"], legacy["dishes"])

    def test_count_once_per_meal_and_filter(self):
        self.dish("Stew", [self.a, self.b])
        self.dish("Salad", [self.a])
        self.configure(self.rule(self.a), self.rule(self.b, slots=[self.dinner]),
                       self.rule(self.a, days=[4]), self.rule(self.a, slots=[self.kita]))
        self.plan("Stew", self.kita)
        self.plan("Stew", self.dinner, status="eaten")
        self.plan("Salad", self.dinner)
        self.plan("Salad", self.dinner, "2026-03-05", "cancelled")
        self.plan("Salad", self.dinner, "2026-03-09")
        self.assertEqual(self.v["counts"], [2, 1, 0, 1])

    def test_multi_goal_and_reasons(self):
        best = self.dish("Beans", [self.a, self.b], slots=[self.dinner])
        self.dish("Bread", [self.a])
        self.configure(self.rule(self.a), self.rule(self.b),
                       self.rule(self.b, "prefer", days=[3,4,5,6,7]))
        picks = self.call("suggest")
        pick = next(p for p in picks if p["dish"] == best)
        self.assertEqual(pick["helps"], [0,1])
        self.assertEqual(pick["preferred"], [2])
        self.call("accept", items=[pick])
        self.assertEqual(self.v["counts"], [1,1,1])

    def test_cap_and_manual_entries(self):
        self.dish("A", [self.c])
        key = self.dish("B", [self.c])
        self.configure(self.rule(self.c, "max", 1, slots=[self.dinner]))
        self.plan("A", self.dinner)
        self.assertEqual(self.call("suggest")[0]["slot"], self.lunch)
        with self.assertRaises(Invalid):
            self.call("accept", items=[dict(slot=self.dinner, dish=key, date="2026-03-05")])
        self.plan("B", self.dinner, "2026-03-05")
        self.assertEqual(self.v["counts"], [2])

    def test_off_and_unsuitable(self):
        self.dish("Breakfast", [self.b], slots=[self.kita])
        manual = self.dish("Special", [self.a], auto=False)
        self.configure(self.rule(self.a))
        self.assertFalse(self.call("suggest"))
        with self.assertRaises(Invalid):
            self.call("accept", items=[dict(slot=self.dinner, dish=manual, date=str(TODAY))])
        self.plan("Special", self.dinner)
        self.assertEqual(self.v["counts"], [1])

    def test_sources_and_week_boundary(self):
        self.dish("A", [self.b])
        self.dish("B", [self.b], slots=[self.dinner])
        self.plan("A", self.kita, "2026-03-03")
        self.assertEqual(self.call("suggest")[0]["repeated"], [self.b])
        self.call("categories", categories=self.v["categories"], weekly=[], sources=[])
        self.assertEqual(self.call("suggest")[0]["repeated"], [])
        self.call("categories", categories=self.v["categories"], weekly=[], sources=[self.dinner])
        self.plan("A", self.dinner, "2026-03-08")
        self.assertEqual(self.call("suggest", week="2026-03-09")[0]["repeated"], [self.b])

    def test_limits_apply_across_batch_and_skip_impossible_goals(self):
        ids = [self.dish(name, [self.a]) for name in ("One", "Two", "Three")]
        self.configure(self.rule(self.a, "min", 3), self.rule(self.a, "max", 1))
        self.assertEqual(len(self.call("suggest")), 1)
        with self.assertRaises(Invalid):
            self.call("accept", items=[dict(slot=self.dinner, dish=key, date=f"2026-03-0{i+4}")
                                       for i,key in enumerate(ids)])
        self.assertEqual(self.call("view")["meals"], [])

    def test_update_categories_and_backup(self):
        self.dish("Soup", [self.a, self.b])
        self.configure(self.rule(self.a))
        backup = self.call("export")
        self.call("categories", categories=self.v["categories"][1:], weekly=[], sources=[])
        self.assertEqual(self.v["dishes"][0]["categories"], [self.b])
        self.call("import", backup=backup)
        self.assertEqual(backup, self.call("export"))
        for key, value in (("recipe","javascript:alert(1)"), ("categories",["unknown"]),
                           ("minutes",0), ("auto",1), ("cents",-1), ("slots",[self.a])):
            bad = deepcopy(backup)
            bad["dishes"][0][key] = value
            with self.assertRaises(Invalid):
                self.call("import", backup=bad)
        self.assertEqual(backup, self.call("export"))
