"""Household rules and deterministic validation, independent of Home Assistant."""

from datetime import date, time
from random import choices
from statistics import mean
from unicodedata import normalize
from uuid import uuid4

VERSION = 1
DEFAULTS = {"taste": 60, "variety": 40, "pause": 7}


class Invalid(ValueError):
    """Client input or outdated revision."""


def check(ok, message="invalid"):
    if not ok:
        raise Invalid(message)


def uid():
    return uuid4().hex


def label(value):
    check(isinstance(value, str))
    name = " ".join(normalize("NFKC", value).split())
    check(0 < len(name) <= 100)
    return name


def initial(names, german):
    people = [{"id": uid(), "name": label(n)} for n in names]
    slots = []
    for name, at, days, auto in [
        ("Kindergarten", "11:30", [1, 2, 3, 4, 5], False),
        ("Mittagessen" if german else "Lunch", "12:30", [6, 7], True),
        ("Abendessen" if german else "Dinner", "18:00", list(range(1, 8)), True),
    ]:
        slots.append(dict(id=uid(), name=name, time=at, days=days, auto=auto,
                          rate=True, people=[]))
    return dict(version=VERSION, people=people, slots=slots, dishes=[], meals=[],
                rules=DEFAULTS.copy())


def day(value):
    parsed = date.fromisoformat(value)
    check(parsed.isoformat() == value)
    return parsed


def index(rows, named=True):
    check(isinstance(rows, list))
    result, names = {}, set()
    for row in rows:
        key = row["id"]
        check(isinstance(key, str) and len(key) == 32 and
              all(c in "0123456789abcdef" for c in key) and key not in result)
        if named:
            row["name"] = label(row["name"])
            name = row["name"].casefold()
            check(name not in names, "duplicate")
            names.add(name)
        result[key] = row
    return result


def validate(data, today):
    check(set(data) == {"version", "people", "slots", "dishes", "meals", "rules"})
    check(data["version"] == VERSION, "version")
    people, slots, dishes = [index(data[k]) for k in ("people", "slots", "dishes")]
    check(people and slots)
    for row in people.values():
        check(set(row) == {"id", "name"})
    # Legacy dishes have no archive flag and remain active.
    for dish in dishes.values():
        check(set(dish) <= {"id", "name", "archived"})
        check(type(dish.get("archived", False)) is bool)
    for s in slots.values():
        check(set(s) == {"id", "name", "days", "time", "auto", "rate", "people"})
        check(type(s["auto"]) is bool and type(s["rate"]) is bool)
        days = s["days"]
        check(isinstance(days, list) and days and len(set(days)) == len(days)
              and all(type(d) is int and 1 <= d <= 7 for d in days))
        check(time.fromisoformat(s["time"]).isoformat(timespec="minutes") == s["time"])
        members = s["people"]
        check(isinstance(members, list) and set(members) <= people.keys()
              and len(members) == len(set(members)))
    rules = data["rules"]
    check(set(rules) == DEFAULTS.keys() and
          all(type(n) is int and 0 <= n <= 100 for n in rules.values()))
    check(rules["taste"] + rules["variety"] > 0)
    seen = set()
    for m in index(data["meals"], False).values():
        check(set(m) == {"id", "date", "slot", "dish", "votes", "status"})
        when = day(m["date"])
        check(m["slot"] in slots and m["dish"] in dishes)
        check(m["status"] in ("planned", "eaten", "cancelled"))
        if m["status"] == "eaten":
            check(when <= today, "future")
        if m["status"] != "cancelled":
            k = (when, m["slot"], m["dish"])
            check(k not in seen, "duplicate")
            seen.add(k)
        votes = m["votes"]
        check(isinstance(votes, dict) and votes and votes.keys() <= people.keys())
        for star in votes.values():
            check(star is None or (m["status"] == "eaten" and type(star) is int
                                   and 1 <= star <= 5))


def add_dishes(data, names):
    """Append unique names only, without creating any meal occurrences."""
    check(isinstance(names, list) and 1 <= len(names) <= 1000, "batch")
    known = {d["name"].casefold(): d for d in data["dishes"]}
    counts = dict(added=0, duplicate=0, archived=0)
    for raw in names:
        name = label(raw)
        key = name.casefold()
        if key in known:
            counts["archived" if known[key].get("archived") else "duplicate"] += 1
            continue
        dish = {"id": uid(), "name": name}
        known[key] = dish
        data["dishes"].append(dish)
        counts["added"] += 1
    return counts


def edit(data, cmd, today):
    action = cmd["action"]
    if action == "add_dishes":
        return add_dishes(data, cmd["names"])
    if action in ("rename_dish", "archive_dish"):
        dish = index(data["dishes"])[cmd["id"]]
        if action == "rename_dish":
            dish["name"] = label(cmd["name"])
        else:
            check(type(cmd["archived"]) is bool)
            dish["archived"] = cmd["archived"]
    elif action == "settings":
        for key in ("people", "slots", "rules"):
            data[key] = cmd[key]
    elif action == "save":
        saved = index(data["meals"], False)
        old = saved.get(cmd.get("id"))
        check(old is not None or not cmd.get("id"))
        name = label(cmd["name"])
        dish = next((d for d in data["dishes"]
                     if d["name"].casefold() == name.casefold()), None)
        if not dish:
            dish = {"id": uid(), "name": name}
            data["dishes"].append(dish)
        check(not dish.get("archived") or (old and old["dish"] == dish["id"]), "archived")
        when = day(cmd["date"])
        slot = index(data["slots"])[cmd["slot"]]
        if not old or (old["date"], old["slot"]) != (cmd["date"], slot["id"]):
            check(when.isoweekday() in slot["days"])
        if old and old["status"] == "eaten":
            check(old["dish"] == dish["id"] and old["date"] == cmd["date"]
                  and old["slot"] == slot["id"], "locked")
        votes = cmd["votes"]
        if not slot["rate"]:
            check(all(v is None or (old and old["votes"].get(p) == v)
                      for p, v in votes.items()))
        item = dict(id=old["id"] if old else uid(), date=cmd["date"],
                    slot=slot["id"], dish=dish["id"], votes=votes, status=cmd["status"])
        if old:
            old.update(item)
        else:
            data["meals"].append(item)
    elif action == "accept":
        for item in cmd["items"]:
            slot = index(data["slots"])[item["slot"]]
            check(slot["auto"] and day(item["date"]) >= today)
            check(not any(m["date"] == item["date"] and m["slot"] == slot["id"]
                          for m in data["meals"]), "conflict")
            edit(data, dict(action="save", date=item["date"], slot=slot["id"],
                            name=index(data["dishes"])[item["dish"]]["name"],
                            status="planned", votes=dict.fromkeys(
                                slot["people"] or index(data["people"]))), today)
    else:
        raise Invalid("invalid")


def stats(data):
    result = {d["id"]: dict(count=0, last=None, people={}, average=None)
              for d in data["dishes"]}
    for m in data["meals"]:
        if m["status"] != "eaten":
            continue
        row = result[m["dish"]]
        row["count"] += 1
        row["last"] = max(row["last"] or "", m["date"])
        for person, value in m["votes"].items():
            bucket = row["people"].setdefault(person, dict(count=0, ratings=[]))
            bucket["count"] += 1
            if value is not None:
                bucket["ratings"].append(value)
    for row in result.values():
        values = []
        for bucket in row["people"].values():
            ratings = bucket.pop("ratings")
            bucket["average"] = mean(ratings) if ratings else None
            bucket["rated"] = len(ratings)
            if ratings:
                values.append(bucket["average"])
        if values:
            row["average"] = mean(values)
    return result


def suggest(data, week, today):
    """Sample without replacement, respecting existing plans and nearby dates."""
    from datetime import timedelta

    rules = data["rules"]
    history = stats(data)
    meals = data["meals"]
    occupied = {(m["date"], m["slot"]) for m in meals}
    dates = {key: [] for key in history}
    used = {d["id"] for d in data["dishes"] if d.get("archived")}
    for meal in meals:
        if meal["status"] != "cancelled":
            when = day(meal["date"])
            dates[meal["dish"]].append(when)
            if 0 <= (when - week).days < 7:
                used.add(meal["dish"])
    picks = []
    for offset in range(7):
        when = week + timedelta(days=offset)
        for slot in sorted(data["slots"], key=lambda s: s["time"]):
            if (when < today or not slot["auto"] or when.isoweekday() not in slot["days"]
                    or (when.isoformat(), slot["id"]) in occupied):
                continue
            candidates, weights = [], []
            for key, row in history.items():
                if key in used:
                    continue
                gap = min((abs((when - d).days) for d in dates[key]), default=999)
                if gap < rules["pause"]:
                    continue
                scores = [p["average"] for pid, p in row["people"].items()
                          if (not slot["people"] or pid in slot["people"])
                          and p["average"] is not None]
                score = mean(scores) if scores else None
                weight = rules["taste"] * ((score or 3) / 5) ** 2
                weight += rules["variety"] * min(gap / 28, 1)
                candidates.append(dict(date=when.isoformat(), slot=slot["id"],
                                       dish=key, average=score, last=row["last"]))
                weights.append(max(weight, 0.01))
            if candidates:
                choice = choices(candidates, weights=weights, k=1)[0]
                picks.append(choice)
                used.add(choice["dish"])
    return picks
