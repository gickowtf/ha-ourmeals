"""Household rules and deterministic validation, independent of Home Assistant."""

from datetime import date, time, timedelta
import re
from statistics import mean
from unicodedata import normalize
from urllib.parse import urlsplit
from uuid import NAMESPACE_URL, uuid4, uuid5

VERSION = 4
DEFAULTS = {"taste": 60, "variety": 40, "pause": 7}
DETAILS = {"categories", "slots", "auto", "minutes", "cents", "recipe", "notes"}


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


def upgrade(data, german):
    """Keep earlier household IDs. Dishes without rituals need no extra fields."""
    check(data["version"] in (1, 2, 3, VERSION), "version")
    if data["version"] != VERSION:
        data["skipped"] = []
    if data["version"] != 1:
        data["version"] = VERSION
        return data
    labels = [
        ("Gesund", "Healthy", "🥗", "#398450"),
        ("High Protein", "High Protein", "💪", "#8053b8"),
        ("Fast Food", "Fast food", "🍔", "#ce5a34"),
        ("Nudeln", "Pasta", "🍝", "#ca8b21"),
        ("Fisch", "Fish", "🐟", "#187db8"),
        ("Vegetarisch", "Vegetarian", "🌱", "#168477"),
        ("Schnell", "Quick", "⚡", "#d17700"),
        ("Süßspeise", "Sweet dish", "🥞", "#be4979"),
    ]
    data.update(version=VERSION, weekly=[], categories=[
        dict(id=uid(), name=de if german else en, icon=icon, color=color)
        for de, en, icon, color in labels
    ], sources=[s["id"] for s in data["slots"] if s["name"].casefold() == "kindergarten"])
    return data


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
    return upgrade(dict(version=1, people=people, slots=slots, dishes=[], meals=[],
                        rules=DEFAULTS.copy()), german)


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


def references(values, allowed):
    check(isinstance(values, list) and all(isinstance(v, str) for v in values))
    check(len(set(values)) == len(values) and set(values) <= allowed.keys(), "reference")


def validate_details(dish, categories, slots):
    check(set(dish) <= {"id", "name", "archived", "rituals"} | DETAILS)
    seen = set()
    check(isinstance(dish.get("rituals", []), list), "ritual")
    for r in dish.get("rituals", []):
        check(set(r) == {"slot", "day", "since"}, "ritual")
        key = (r["slot"], r["day"])
        check(key not in seen and r["slot"] in slots and type(r["day"]) is int
              and r["day"] in slots[r["slot"]]["days"], "ritual")
        day(r["since"])
        seen.add(key)
    for key in ("auto", "archived"):
        check(type(dish.get(key, False)) is bool)
    references(dish.get("categories", []), categories)
    references(dish.get("slots", []), slots)
    for key, low, high in (("minutes", 1, 10080), ("cents", 0, 9999999)):
        value = dish.get(key)
        check(value is None or (type(value) is int and low <= value <= high), "number")
    notes, url = dish.get("notes", ""), dish.get("recipe", "")
    check(isinstance(notes, str) and len(notes) <= 2000)
    check(isinstance(url, str) and len(url) <= 2048)
    if url:
        parts = urlsplit(url)
        check(parts.scheme in ("https", "http") and parts.hostname and not parts.username
              and not re.search(r"[\s\\\x00-\x1f]", url), "recipe")


def validate(data, today):
    check(set(data) == {"version", "skipped", "people", "slots", "dishes", "meals", "rules",
                        "weekly", "categories", "sources"})
    check(data["version"] == VERSION, "version")
    skipped = data["skipped"]
    check(isinstance(skipped, list) and all(isinstance(k, str) and
          re.fullmatch(r"[a-f0-9]{12}5[a-f0-9]{19}", k) for k in skipped))
    check(len(set(skipped)) == len(skipped))
    people, slots, dishes = [index(data[k]) for k in ("people", "slots", "dishes")]
    check(people and slots)
    for row in people.values():
        check(set(row) == {"id", "name"})
    categories = index(data["categories"])
    references(data["sources"], slots)
    for cat in categories.values():
        check(set(cat) == {"id", "name", "icon", "color"})
        check(isinstance(cat["icon"], str) and len(cat["icon"]) <= 16)
        check(re.fullmatch(r"#[a-fA-F0-9]{6}", cat["color"]))
    check(isinstance(data["weekly"], list) and len(data["weekly"]) <= 100)
    for rule in data["weekly"]:
        check(set(rule) == {"category", "kind", "target", "days", "slots"})
        check(rule["category"] in categories and rule["kind"] in ("min", "max", "prefer"))
        check(type(rule["target"]) is int and 0 <= rule["target"] <= 999)
        references(rule["slots"], slots)
        days = rule["days"]
        check(isinstance(days, list) and days and len(set(days)) == len(days)
              and all(type(d) is int and 1 <= d <= 7 for d in days))
    for dish in dishes.values():
        validate_details(dish, categories, slots)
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


def occurrences(data, start, length):
    """Project weekly plans without writing on reads or duplicating exceptions."""
    end = start + timedelta(days=length)
    result = []
    saved = set(data["skipped"])
    existing = set()
    for meal in data["meals"]:
        # A moved or substituted occurrence still suppresses its original date.
        saved.add(meal["id"])
        if start <= day(meal["date"]) < end:
            result.append(meal)
            existing.add((meal["date"], meal["slot"], meal["dish"]))
    slots = {s["id"]: s for s in data["slots"]}
    people = [p["id"] for p in data["people"]]
    for dish in data["dishes"]:
        if dish.get("archived"):
            continue
        for rule in dish.get("rituals", []):
            slot = slots[rule["slot"]]
            first = (rule["day"] - start.isoweekday()) % 7
            for offset in range(first, length, 7):
                iso = (start + timedelta(days=offset)).isoformat()
                if iso < rule["since"] or (iso, slot["id"], dish["id"]) in existing:
                    continue
                key = uuid5(NAMESPACE_URL, f"ourmeals/{dish['id']}/{slot['id']}/{iso}").hex
                if key not in saved:
                    result.append(dict(id=key, date=iso, slot=slot["id"], dish=dish["id"],
                                       votes=dict.fromkeys(slot["people"] or people),
                                       status="planned", ritual=True))
    return result


def edit_cells(data, cmd, today):
    """Apply one column change to one dish or a selection, within the store transaction."""
    dishes = index(data["dishes"])
    ids, field, value = cmd["ids"], cmd["field"], cmd["value"]
    references(ids, dishes)
    check(ids and (len(ids) == 1 or field == "categories"))
    for key in ids:
        dish = dishes[key]
        if field in ("categories", "slots"):
            check(type(value) is bool)
            ref = cmd["key"]
            references([ref], index(data[field]))
            items = dish.setdefault(field, [])
            if value and ref not in items:
                items.append(ref)
            elif not value and ref in items:
                items.remove(ref)
        elif field == "rituals":
            slot, dow = cmd["key"], cmd["day"]
            check(type(value) is bool and type(dow) is int and slot in index(data["slots"])
                  and dow in index(data["slots"])[slot]["days"], "ritual")
            rules = dish.setdefault("rituals", [])
            match = next((r for r in rules if (r["slot"], r["day"]) == (slot, dow)), None)
            if value and not match:
                rules.append(dict(slot=slot, day=dow, since=today.isoformat()))
            elif not value and match:
                rules.remove(match)
        else:
            check(field in ("auto", "minutes", "cents", "recipe", "notes"))
            dish[field] = value


def hide_revealed_ritual(data, previous):
    """Removing a manual entry can uncover an identical weekly occurrence."""
    for meal in occurrences(data, day(previous["date"]), 1):
        if (meal.get("ritual") and meal["dish"] == previous["dish"]
                and meal["slot"] == previous["slot"]):
            data["skipped"].append(meal["id"])


def delete_meal(data, cmd):
    when = day(cmd["date"])
    meal = next((m for m in occurrences(data, when, 1) if m["id"] == cmd["id"]), None)
    check(meal is not None, "conflict")
    if not meal.get("ritual"):
        data["meals"].remove(meal)
    # Weekly occurrences use UUIDv5, including ones moved to another day.
    # Only retain the identifier, never participants or ratings.
    if meal["id"][12] == "5" and meal["id"] not in data["skipped"]:
        data["skipped"].append(meal["id"])
    hide_revealed_ritual(data, meal)


def edit(data, cmd, today):
    action = cmd["action"]
    if action == "delete":
        return delete_meal(data, cmd)
    if action == "dish_cells":
        return edit_cells(data, cmd, today)
    if action == "add_dishes":
        return add_dishes(data, cmd["names"])
    if action == "dish_details":
        dish = index(data["dishes"])[cmd["id"]]
        check(set(cmd["details"]) == DETAILS)
        dish.update(cmd["details"])
        if "rituals" in cmd:
            check(isinstance(cmd["rituals"], list), "ritual")
            starts = {(r["slot"], r["day"]): r["since"] for r in dish.get("rituals", [])}
            dish["rituals"] = [
                dict(slot=r["slot"], day=r["day"],
                     since=starts.get((r["slot"], r["day"]), today.isoformat()))
                for r in cmd["rituals"]
            ]
    elif action == "categories":
        keep = index(cmd["categories"])
        for dish in data["dishes"]:
            if "categories" in dish:
                dish["categories"] = [c for c in dish["categories"] if c in keep]
        for key in ("categories", "weekly", "sources"):
            data[key] = cmd[key]
    elif action in ("rename_dish", "archive_dish"):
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
        if old is None and cmd.get("id"):
            original = day(cmd.get("original_date", cmd["date"]))
            generated = next((m for m in occurrences(data, original, 1)
                              if m.get("ritual") and m["id"] == cmd["id"]), None)
            check(generated is not None, "conflict")
            old = {k: v for k, v in generated.items() if k != "ritual"}
            data["meals"].append(old)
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
        if cmd["status"] != "cancelled":
            check(not any(m.get("ritual") and m["slot"] == slot["id"]
                          and m["dish"] == dish["id"] for m in occurrences(data, when, 1)),
                  "duplicate")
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
            previous = old.copy()
            old.update(item)
            if (previous["date"], previous["slot"]) != (item["date"], item["slot"]):
                hide_revealed_ritual(data, previous)
        else:
            data["meals"].append(item)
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
