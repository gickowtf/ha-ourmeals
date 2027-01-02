"""Transactional household snapshots. All I/O runs on the HA executor."""

import json
import sqlite3
from contextlib import closing
from datetime import timedelta

from .model import VERSION, check, day, edit, initial, occurrences, stats, upgrade, validate
from .planner import Week, base_weight


def migrate(db):
    version = db.execute("PRAGMA user_version").fetchone()[0]
    check(version in (0, 1), "version")
    if version == 0:
        db.execute("CREATE TABLE household (id INTEGER PRIMARY KEY CHECK(id=1), "
                   "revision INTEGER NOT NULL, document TEXT NOT NULL)")
        db.execute("PRAGMA user_version=1")


class Store:
    def __init__(self, path):
        self.path = path
        self.german = False

    def request(self, cmd, today, seed=None):
        with closing(sqlite3.connect(self.path, timeout=10)) as db, db:
            db.execute("BEGIN IMMEDIATE" if seed or cmd["action"] not in
                       ("view", "suggest", "export") else "BEGIN")
            if seed:
                self.german = seed[1]
                migrate(db)
            row = db.execute("SELECT revision, document FROM household").fetchone()
            if row is None:
                check(seed is not None)
                data = initial(*seed)
                validate(data, today)
                rev = 1
                db.execute("INSERT INTO household VALUES (1, ?, ?)", (rev, json.dumps(data)))
            else:
                rev, raw = row
                data = json.loads(raw)
                if data["version"] != VERSION:
                    upgrade(data, self.german)
                    validate(data, today)
                    rev += 1
                    db.execute("UPDATE household SET revision=?, document=? WHERE id=1",
                               (rev, json.dumps(data, ensure_ascii=False)))
            action = cmd["action"]
            if action == "export":
                return data
            view = cmd.get("view", "week")
            lengths = {"week": 7, "today": 1, "today_tomorrow": 2, "five_days": 5}
            check(view in lengths)
            week = day(cmd.get("week", today.isoformat())) if view == "week" else today
            week -= timedelta(days=week.weekday())
            check(1900 <= week.year <= 9998)
            start = week if view == "week" else today
            length = lengths[view]
            visible = [start + timedelta(days=i) for i in range(length)]
            weeks = sorted({d - timedelta(days=d.weekday()) for d in visible})
            report = None
            if action != "view":
                check(cmd.get("revision") == rev, "conflict")
                if action in ("suggest", "accept"):
                    check(cmd.get("start", start.isoformat()) == start.isoformat(), "conflict")
                if action == "suggest":
                    picks = []
                    for monday in weeks:
                        plan = Week(data, monday, visible)
                        batch = plan.suggest(today)
                        picks.extend(batch)
                        # This request-local snapshot is never written to SQLite.
                        # Monday needs Sunday's picks for repeat and variety rules.
                        if batch and monday != weeks[-1]:
                            plan.accept(batch, today)
                    return picks
                if action == "import":
                    data = upgrade(cmd["backup"], self.german)
                elif action == "accept":
                    items = cmd["items"]
                    check(isinstance(items, list) and items, "conflict")
                    batches = {monday: [] for monday in weeks}
                    for item in items:
                        when = day(item["date"])
                        check(when in visible, "conflict")
                        batches[when - timedelta(days=when.weekday())].append(item)
                    for monday, batch in batches.items():
                        if batch:
                            Week(data, monday, visible).accept(batch, today)
                else:
                    report = edit(data, cmd, today)
                validate(data, today)
                if report is None or report["added"]:
                    rev += 1
                    db.execute("UPDATE household SET revision=?, document=? WHERE id=1",
                               (rev, json.dumps(data, ensure_ascii=False)))
            plan = Week(data, week)
            history = stats(data)
            # Manual planning has no specific target group or slot yet.
            anchor = today if today in visible else start
            weights = {key: base_weight(data["rules"], row["average"], plan.gap(key, anchor))
                       for key, row in history.items()}
            return dict(revision=rev, today=today.isoformat(), week=week.isoformat(), view=view,
                        report=report, categories=data["categories"], sources=data["sources"],
                        weekly=data["weekly"], counts=plan.counts,
                        next_counts=Week(data, weeks[1]).counts if len(weeks) > 1 else None,
                        people=data["people"], slots=data["slots"], rules=data["rules"],
                        dishes=data["dishes"], stats=history, weights=weights,
                        meals=occurrences(data, start, length))
