"""Plan free slots while keeping existing meals and weekly category limits."""

from collections import defaultdict
from datetime import timedelta
from random import choices
from statistics import mean

from .model import check, day, edit, index, occurrences, stats


def base_weight(rules, score, gap):
    """Shared taste and variety score before slot-specific adjustments."""
    return rules["taste"] * ((score or 3) / 5) ** 2 + rules["variety"] * min(gap / 28, 1)


def applies(rule, when, slot_id):
    return when.isoweekday() in rule["days"] and (
        not rule["slots"] or slot_id in rule["slots"]
    )


class Week:
    def __init__(self, data, monday, visible=None):
        self.data = data
        self.monday = monday
        self.visible = visible
        self.rules = data["weekly"]
        self.slots = index(data["slots"])
        self.dishes = index(data["dishes"])
        self.counts = [0] * len(self.rules)
        self.sources = defaultdict(list)
        self.dates = defaultdict(list)
        self.used = set()
        self.occupied = set()
        grouped = defaultdict(set)
        # Include the preceding Sunday for the variety rule, even at New Year.
        rituals = (m for m in occurrences(data, monday - timedelta(days=1), 8)
                   if m.get("ritual"))
        for m in [*data["meals"], *rituals]:
            when = day(m["date"])
            slot = m["slot"]
            self.occupied.add((when, slot))
            if m["status"] == "cancelled":
                continue
            key = m["dish"]
            self.dates[key].append(when)
            tags = self.dishes[key].get("categories", [])
            if slot in data["sources"]:
                self.sources[when].append((self.slots[slot]["time"], tags))
            if 0 <= (when - monday).days < 7:
                self.used.add(key)
                grouped[when, slot].update(tags)
        for (when, slot), tags in grouped.items():
            for i, rule in enumerate(self.rules):
                if rule["category"] in tags and applies(rule, when, slot):
                    self.counts[i] += 1

    def available(self, today):
        for offset in range(7):
            when = self.monday + timedelta(days=offset)
            if when < today or (self.visible is not None and when not in self.visible):
                continue
            for slot in sorted(self.slots.values(), key=lambda s: s["time"]):
                if (slot["auto"] and when.isoweekday() in slot["days"]
                        and (when, slot["id"]) not in self.occupied):
                    yield when, slot["id"]

    def gap(self, key, when):
        return min((abs((when - d).days) for d in self.dates.get(key, ())), default=999)

    def candidate(self, key, when, slot_id):
        dish = self.dishes[key]
        if (key in self.used or dish.get("archived") or dish.get("rituals")
                or not dish.get("auto", True)
                or (dish.get("slots") and slot_id not in dish["slots"])):
            return None
        gap = self.gap(key, when)
        if gap < self.data["rules"]["pause"]:
            return None
        tags = dish.get("categories", [])
        matches = tuple(i for i, r in enumerate(self.rules)
                        if r["category"] in tags and applies(r, when, slot_id))
        return gap, matches

    def below_caps(self, matches, counts):
        return all(self.rules[i]["kind"] != "max" or counts[i] < self.rules[i]["target"]
                   for i in matches)

    def prior_tags(self, when, slot_id):
        tags = set()
        for _, group in self.sources[when - timedelta(days=1)]:
            tags.update(group)
        for at, group in self.sources[when]:
            if at < self.slots[slot_id]["time"]:
                tags.update(group)
        return tags

    def accept(self, items, today):
        """Recheck hard restrictions even for a hand-crafted preview request."""
        free = set(self.available(today))
        check(isinstance(items, list) and 0 < len(items) <= len(free), "conflict")
        for item in items:
            when, sid, key = day(item["date"]), item["slot"], item["dish"]
            check((when, sid) in free, "conflict")
            free.remove((when, sid))
            candidate = self.candidate(key, when, sid)
            check(candidate and self.below_caps(candidate[1], self.counts), "conflict")
            for i in candidate[1]:
                self.counts[i] += 1
            self.used.add(key)
            voters = self.slots[sid]["people"] or index(self.data["people"])
            edit(self.data, dict(action="save", date=item["date"], slot=sid,
                                 name=self.dishes[key]["name"], status="planned",
                                 votes=dict.fromkeys(voters)), today)

    def suggest(self, today):
        history = stats(self.data)
        rules = self.data["rules"]
        options = {}
        for when, sid in self.available(today):
            group = self.slots[sid]["people"]
            earlier = self.prior_tags(when, sid)
            options[when, sid] = []
            for key, row in history.items():
                candidate = self.candidate(key, when, sid)
                if candidate is None:
                    continue
                gap, matches = candidate
                scores = [p["average"] for pid, p in row["people"].items()
                          if (not group or pid in group) and p["average"] is not None]
                score = mean(scores) if scores else None
                weight = base_weight(rules, score, gap)
                repeated = sorted(earlier.intersection(self.dishes[key].get("categories", [])))
                preferred = [i for i in matches if self.rules[i]["kind"] == "prefer"]
                weight *= (3 if preferred else 1) * (0.25 if repeated else 1)
                pick = dict(date=when.isoformat(), slot=sid, dish=key, average=score,
                            last=row["last"], repeated=repeated, preferred=preferred)
                options[when, sid].append((pick, matches, max(weight, 0.001)))
        # Several bounded draws reduce avoidable shortfalls under overlapping targets.
        attempts = 1 if not self.rules else min(12, max(1, 150000 // max(
            1, sum(map(len, options.values())))))
        return min((self.draw(options) for _ in range(attempts)), key=lambda r: r[:2])[2]

    def draw(self, options):
        counts, used, picks = self.counts.copy(), set(), []
        remaining = dict(options)
        while remaining:
            goals = {i for i, r in enumerate(self.rules)
                     if r["kind"] == "min" and counts[i] < r["target"]}
            best = 0
            pool = []
            for pos, rows in remaining.items():
                for pick, matches, weight in rows:
                    if pick["dish"] in used or not self.below_caps(matches, counts):
                        continue
                    helps = goals.intersection(matches)
                    if len(helps) > best:
                        pool.clear()
                        best = len(helps)
                    if len(helps) == best:
                        pool.append((pos, pick, matches, weight, sorted(helps)))
                # Fill chronologically when there are no outstanding objectives.
                if not goals and pool:
                    break
            if not pool:
                break
            if not best:
                pool = [row for row in pool if row[0] == pool[0][0]]
            pos, pick, matches, _, helps = choices(pool, weights=[r[3] for r in pool], k=1)[0]
            del remaining[pos]
            used.add(pick["dish"])
            picks.append(dict(pick, helps=helps))
            for i in matches:
                counts[i] += 1
        missing = sum(max(0, r["target"] - counts[i]) for i, r in enumerate(self.rules)
                      if r["kind"] == "min")
        picks.sort(key=lambda p: (p["date"], self.slots[p["slot"]]["time"]))
        return missing, -len(picks), picks
