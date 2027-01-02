"""Weekly recurrence, day views, persistence and exceptions."""

from datetime import date, timedelta
from pathlib import Path
import tempfile
import unittest

from test_store import Store, Invalid

SUNDAY = date(2023, 12, 31)


class RitualTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.store = Store(Path(tmp.name) / "rituals.sqlite3")
        self.v = self.store.request(dict(action="view"), SUNDAY, (["Ada", "Bo"], True))
        self.who = self.v["people"][0]["id"]
        self.kita, self.lunch, self.dinner = [s["id"] for s in self.v["slots"]]
        self.call("add_dishes", names=["Brot", "Pizza"])
        self.bread = self.v["dishes"][0]["id"]
        self.ritual = dict(slot=self.dinner, day=7)
        self.details = dict(categories=[self.v["categories"][0]["id"]], slots=[], auto=False,
                            minutes=None, cents=None, recipe="", notes="")

    def call(self, action="view", now=SUNDAY, **args):
        reply = self.store.request(dict(action=action, revision=self.v["revision"], **args), now)
        if action not in ("suggest", "export"):
            self.v = reply
        return reply

    def schedule(self, *rituals, **kw):
        return self.call("dish_details", id=self.bread, details=self.details,
                         rituals=list(rituals), **kw)

    def save(self, **kw):
        args = dict(date=str(SUNDAY), slot=self.dinner, name="Brot",
                    status="planned", votes={self.who: None})
        return self.call("save", **(args | kw))

    def test_sunday_monday_cross_year_and_local_midnight(self):
        self.schedule(self.ritual, dict(slot=self.kita, day=1))
        self.save(name="Pizza", date="2024-01-01", view="today_tomorrow")
        self.assertEqual(len(self.v["meals"]), 3)
        today = self.call(view="today")["meals"]
        self.assertEqual([m["date"] for m in today], ["2023-12-31"])
        self.assertEqual(len(self.call(view="week")["meals"]), 1)
        tomorrow = self.call(view="today", now=SUNDAY+timedelta(days=1),
                             week=str(SUNDAY))["meals"]
        self.assertCountEqual([m["slot"] for m in tomorrow], [self.kita, self.dinner])
        self.assertTrue(all(m["date"] == "2024-01-01" for m in tomorrow))
        with self.assertRaises(Invalid):
            self.call(view="unknown")

    def test_today_and_two_day_scope(self):
        monday = SUNDAY + timedelta(days=1)
        today = self.call("suggest", now=monday, view="today", week="2024-01-15")
        self.assertEqual([p["date"] for p in today], ["2024-01-01"])
        both = self.call("suggest", now=monday, view="today_tomorrow")
        self.assertEqual([p["date"] for p in both], ["2024-01-01", "2024-01-02"])
        with self.assertRaisesRegex(Invalid, "conflict"):
            self.call("accept", now=monday, view="today", items=both)
        with self.assertRaisesRegex(Invalid, "conflict"):
            self.call("accept", now=monday+timedelta(days=1), view="today_tomorrow",
                      items=both[1:], start="2024-01-01")
        self.assertEqual(self.call("export")["meals"], [])
        self.call("accept", now=monday, view="today", items=today)
        self.assertEqual([m["date"] for m in self.call("export")["meals"]], ["2024-01-01"])

    def test_rolling_five_days(self):
        view = "five_days"
        self.schedule(self.ritual)
        self.call("add_dishes", names=["Soup", "Pie", "Rice", "Salad", "Pasta", "Stew"])
        self.save(name="Pizza", date="2024-01-05")
        self.save(name="Pizza", date="2023-12-30")
        data = self.call(view=view, week="2023-12-18")
        self.assertEqual([m["date"] for m in data["meals"]], [str(SUNDAY)])
        self.assertIsNotNone(data["next_counts"])
        picks = self.call("suggest", view=view)
        self.assertEqual([p["date"] for p in picks],
                         [str(SUNDAY+timedelta(days=i)) for i in range(5)])
        self.assertEqual(len({p["dish"] for p in picks}), 5)
        with self.assertRaisesRegex(Invalid, "conflict"):
            self.call("accept", view=view, items=picks+[dict(picks[0], date="2024-01-05")])
        self.assertEqual(len(self.call("export")["meals"]), 2)
        self.call("accept", view=view, items=picks)
        self.assertEqual(len(self.v["meals"]), 6)
        monday = self.call(view=view, now=SUNDAY+timedelta(days=1))
        self.assertIsNone(monday["next_counts"])
        self.assertEqual({m["date"] for m in monday["meals"]},
                         {str(SUNDAY+timedelta(days=i)) for i in range(1, 6)})

    def test_sunday_monday_ritual_and_pause(self):
        self.schedule(self.ritual)
        view = "today_tomorrow"
        picks = self.call("suggest", view=view)
        self.assertEqual([(p["date"], p["slot"]) for p in picks], [(str(SUNDAY), self.lunch)])
        self.assertEqual(self.call("export")["meals"], [])
        repeat = dict(picks[0], date="2024-01-01", slot=self.dinner)
        with self.assertRaisesRegex(Invalid, "conflict"):
            self.call("accept", view=view, items=[repeat, *picks])
        self.assertEqual(self.call("export")["meals"], [])
        self.call("add_dishes", names=["Suppe"])
        both = self.call("suggest", view=view)
        self.assertEqual([p["date"] for p in both], [str(SUNDAY), "2024-01-01"])
        self.assertNotEqual(both[0]["dish"], both[1]["dish"])
        self.call("accept", view=view, items=both[::-1])
        self.assertEqual(len(self.v["meals"]), 3)
        self.assertEqual(len(self.call("export")["meals"]), 2)

    def test_separate_weekly_limits_include_hidden_days(self):
        self.schedule(self.ritual)
        self.call("dish_details", id=self.v["dishes"][1]["id"],
                  details=dict(self.details, auto=True))
        rule = dict(category=self.details["categories"][0], kind="max", target=1,
                    slots=[], days=list(range(1, 8)))
        self.call("categories", weekly=[rule], sources=[], categories=self.v["categories"])
        view = "today_tomorrow"
        self.assertEqual(self.call(view=view)["next_counts"], [1])  # Next Sunday's bread
        self.assertFalse(self.call("suggest", view=view))
        self.schedule()
        self.save(date="2023-12-29")
        self.assertEqual(self.call(view=view)["counts"], [1])
        self.assertEqual(self.v["next_counts"], [0])
        picks = self.call("suggest", view=view)
        self.assertEqual([p["date"] for p in picks], ["2024-01-01"])
        self.call("accept", view=view, items=picks)
        self.assertEqual(self.v["next_counts"], [1])

    def test_repeat_is_stable_not_backdated_or_precounted(self):
        self.schedule(self.ritual)
        first = self.v["meals"][0]
        self.assertEqual(len(first["votes"]), 2)
        self.assertTrue(first["ritual"])
        for _ in range(3):
            self.assertEqual(self.call()["meals"], [first])
        self.assertFalse(self.call(week="2023-12-18")["meals"])
        later = self.call(week="2025-01-06")["meals"][0]
        self.assertEqual(later["date"], "2025-01-12")
        self.assertNotEqual(first["id"], later["id"])
        self.assertEqual(self.v["stats"][self.bread]["count"], 0)
        self.assertEqual(self.call("export")["meals"], [])

    def test_confirm_rate_remove_and_restore(self):
        self.schedule(self.ritual)
        key = self.v["meals"][0]["id"]
        for rating in (3, 5):
            self.save(id=key, status="eaten", votes={self.who: rating})
            self.assertEqual(len(self.v["meals"]), 1)
            self.assertEqual(self.v["stats"][self.bread]["count"], 1)
            self.assertEqual(self.v["stats"][self.bread]["average"], rating)
        backup = self.call("export")
        self.schedule()
        self.assertFalse(self.call(week="2024-01-01")["meals"])
        self.assertEqual(self.v["stats"][self.bread]["count"], 1)
        self.call("import", backup=backup, week="2024-01-01")
        self.assertEqual(self.v["meals"][0]["date"], "2024-01-07")

    def test_delete_single_entry_and_rating(self):
        self.save(status="eaten", votes={self.who: 5})
        meal = self.v["meals"][0]
        self.save(name="Pizza")
        with self.assertRaisesRegex(Invalid, "conflict"):
            self.call("delete", date="2024-01-01", id=meal["id"])
        self.call("delete", date=meal["date"], id=meal["id"])
        self.assertEqual(len(self.v["meals"]), 1)
        self.assertEqual(len(self.v["dishes"]), 2)
        self.assertEqual(self.v["stats"][self.bread]["count"], 0)
        self.assertIsNone(self.v["stats"][self.bread]["average"])
        self.assertFalse(self.call("export")["skipped"])

    def test_delete_ritual_frees_slot_and_survives_import(self):
        self.schedule(self.ritual)
        key = self.v["meals"][0]["id"]
        self.call("delete", date=str(SUNDAY), id=key)
        backup = self.call("export")
        self.call("import", backup=backup)
        self.assertFalse(self.v["meals"])
        self.assertEqual(backup["skipped"], [key])
        self.assertEqual(len(self.call(week="2024-01-01")["meals"]), 1)
        self.call("accept", items=[dict(date=str(SUNDAY), slot=self.dinner,
                                        dish=self.v["dishes"][1]["id"])])

    def test_delete_moved_ritual_does_not_restore_original(self):
        self.schedule(self.ritual)
        key = self.v["meals"][0]["id"]
        self.save(id=key, original_date=str(SUNDAY), date="2024-01-01")
        self.call("delete", date="2024-01-01", id=key, view="today_tomorrow")
        self.assertFalse(self.v["meals"])
        self.assertEqual(len(self.call(week="2024-01-01")["meals"]), 1)

    def test_delete_manual_meal_over_ritual(self):
        self.save()
        self.schedule(self.ritual)
        old = self.call("export")
        old.pop("skipped")
        old["version"] = 3
        self.call("import", backup=old)
        self.call("delete", date=str(SUNDAY), id=self.v["meals"][0]["id"])
        self.assertFalse(self.v["meals"])

    def test_skip_one_occurrence(self):
        self.schedule(self.ritual)
        key = self.v["meals"][0]["id"]
        self.save(id=key, status="cancelled")
        self.assertEqual([m["status"] for m in self.v["meals"]], ["cancelled"])
        self.assertEqual(self.call(week="2024-01-01")["meals"][0]["status"], "planned")
        self.assertEqual(self.v["stats"][self.bread]["count"], 0)

    def test_move_or_substitute_only_one_date(self):
        self.schedule(self.ritual)
        key = self.v["meals"][0]["id"]
        self.save(id=key, name="Pizza", date="2024-01-01", original_date=str(SUNDAY))
        self.assertFalse(self.v["meals"])
        self.store = Store(self.store.path)
        moved = self.call(week="2024-01-01")["meals"]
        self.assertEqual([m["date"] for m in moved], ["2024-01-01", "2024-01-07"])
        self.assertEqual(moved[-1]["dish"], self.bread)
        self.assertFalse(self.call(week=str(SUNDAY))["meals"])

    def test_plan_and_category_limits_respect_rituals(self):
        self.schedule(self.ritual)
        rule = dict(category=self.details["categories"][0], kind="min", target=1,
                    slots=[self.dinner], days=[7])
        self.call("categories", weekly=[rule], sources=[], categories=self.v["categories"])
        self.assertEqual(self.v["counts"], [1])
        self.assertEqual([p["slot"] for p in self.call("suggest")], [self.lunch])
        with self.assertRaises(Invalid):
            self.call("accept", items=[dict(date=str(SUNDAY), slot=self.dinner,
                                            dish=self.v["dishes"][1]["id"])])
        self.assertEqual(self.call()["counts"], [1])

    def test_shared_slots_deduplicate_and_preserve_distinct_dishes(self):
        self.save()
        self.schedule(self.ritual)
        self.assertEqual(len(self.v["meals"]), 1)
        self.save(name="Pizza")
        self.assertEqual(len(self.v["meals"]), 2)
        with self.assertRaisesRegex(Invalid, "duplicate"):
            self.save(date="2024-01-07")

    def test_invalid_assignments_are_atomic(self):
        for bad in ([self.ritual, self.ritual], [dict(slot=self.kita, day=7)],
                    [dict(slot="missing", day=7)], [dict(slot=self.dinner, day=True)]):
            with self.assertRaisesRegex(Invalid, "ritual"):
                self.schedule(*bad)
        self.assertFalse(self.call()["meals"])

    def test_v2_upgrade_and_default_participants(self):
        old = self.call("export")
        old["version"] = 2
        old["slots"][-1].update(people=[self.who], auto=False)
        self.call("import", backup=old)
        self.schedule(self.ritual)
        self.assertEqual(self.v["meals"][0]["votes"], {self.who: None})
        self.assertEqual(self.call("export")["version"], 4)
        self.call("archive_dish", id=self.bread, archived=True)
        self.assertFalse(self.v["meals"])
        self.call("archive_dish", id=self.bread, archived=False)
        self.assertEqual(len(self.v["meals"]), 1)
