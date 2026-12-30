"""Transactional household snapshots. All I/O runs on the HA executor."""

import json
import sqlite3
from contextlib import closing
from datetime import timedelta

from .model import Invalid, check, day, edit, initial, stats, suggest, validate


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

    def request(self, cmd, today, seed=None):
        with closing(sqlite3.connect(self.path, timeout=10)) as db, db:
            db.execute("BEGIN IMMEDIATE" if seed or cmd["action"] not in
                       ("view", "suggest", "export") else "BEGIN")
            if seed:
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
            action = cmd["action"]
            if action == "export":
                return data
            week = day(cmd.get("week", today.isoformat()))
            week -= timedelta(days=week.weekday())
            check(1900 <= week.year <= 9998)
            report = None
            if action != "view":
                check(cmd.get("revision") == rev, "conflict")
                if action == "suggest":
                    return suggest(data, week, today)
                if action == "import":
                    data = cmd["backup"]
                else:
                    report = edit(data, cmd, today)
                validate(data, today)
                if report is None or report["added"]:
                    rev += 1
                    db.execute("UPDATE household SET revision=?, document=? WHERE id=1",
                               (rev, json.dumps(data, ensure_ascii=False)))
            return dict(revision=rev, today=today.isoformat(), week=week.isoformat(),
                        report=report,
                        people=data["people"], slots=data["slots"], rules=data["rules"],
                        dishes=data["dishes"], stats=stats(data),
                        meals=[m for m in data["meals"]
                               if 0 <= (day(m["date"]) - week).days < 7])
