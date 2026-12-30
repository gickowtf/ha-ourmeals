"""Transactional household snapshots. All I/O runs on the HA executor."""

import json
import sqlite3
from contextlib import closing
from datetime import timedelta

from .model import VERSION, check, day, edit, initial, occurrences, stats, upgrade, validate
from .planner import Week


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
            check(view in ("week", "today", "today_tomorrow"))
            week = day(cmd.get("week", today.isoformat())) if view == "week" else today
            week -= timedelta(days=week.weekday())
            check(1900 <= week.year <= 9998)
            report = None
            if action != "view":
                check(cmd.get("revision") == rev, "conflict")
                if action == "suggest":
                    return Week(data, week).suggest(today)
                if action == "import":
                    data = upgrade(cmd["backup"], self.german)
                elif action == "accept":
                    Week(data, week).accept(cmd["items"], today)
                else:
                    report = edit(data, cmd, today)
                validate(data, today)
                if report is None or report["added"]:
                    rev += 1
                    db.execute("UPDATE household SET revision=?, document=? WHERE id=1",
                               (rev, json.dumps(data, ensure_ascii=False)))
            start = week if view == "week" else today
            length = {"week": 7, "today": 1, "today_tomorrow": 2}[view]
            return dict(revision=rev, today=today.isoformat(), week=week.isoformat(), view=view,
                        report=report, categories=data["categories"], sources=data["sources"],
                        weekly=data["weekly"], counts=Week(data, week).counts,
                        people=data["people"], slots=data["slots"], rules=data["rules"],
                        dishes=data["dishes"], stats=stats(data),
                        meals=occurrences(data, start, length))
