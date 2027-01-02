"""Exercise the actual card against a temporary store and a simulated HA transport."""

from datetime import timedelta
from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from test_store import COMP, Store, TODAY


def smoke(page, db):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    today = TODAY
    page.expose_function("callStore", lambda msg: db.request(msg["command"], today))
    page.set_content('<html lang="de"><body style="font:15px sans-serif"></body></html>')
    page.add_script_tag(path=str(COMP / "www" / "ourmeals-card.js"))
    page.evaluate("""() => {
        const card = document.createElement('ourmeals-card');
        card.preview = false;  // Home Assistant assigns this on dashboard cards.
        card.setConfig({title:'Weekly plan'});
        document.body.append(card);
        card.hass = {user:{is_admin:true},states:{},language:'de',callWS:window.callStore};
    }""")
    page.set_default_timeout(5000)

    def act(key):
        return page.locator(f'[data-act="{key}"]')

    def dinner():
        page.locator('[data-act=add][data-key^="2026-03-04"]').last.click()

    page.get_by_text("Weekly plan").wait_for()
    assert "icon.png" in page.locator("img.brand").get_attribute("src")
    act("library").click()
    page.locator(".batch summary").click()
    page.locator("#dish-names").fill("Risotto\n\n risotto \nLasagne")
    act("dish-add").click()
    page.get_by_text("2 hinzugefügt", exact=False).wait_for()
    mode = page.locator("#sheet-mode")
    rows = page.locator("tbody tr")
    assert rows.count() == 2
    page.locator(".row-select").first.check()
    page.locator(".row-select").last.check()
    act("bulk").first.click()
    page.get_by_text("Gespeichert · 2", exact=True).wait_for()
    assert page.locator('[data-field="categories"]:checked').count() == 2
    page.locator(".row-select").first.check()
    page.locator(".row-select").last.check()
    act("bulk").last.click()
    page.locator(".bulk").wait_for(state="hidden")
    assert page.locator('[data-field="categories"]:checked').count() == 0
    act("sort").first.click()
    assert "Risotto" in rows.first.inner_text()
    page.locator("#dish-search").fill("Riso")
    mode.select_option("properties")
    name = page.locator('[data-field="name"]')
    name.fill("Pilzrisotto")
    name.press("Enter")
    page.get_by_text("Gespeichert", exact=True).wait_for()
    act("dish-toggle").click()
    page.get_by_text("Archiv (1)", exact=True).wait_for()
    act("back").click()
    dinner()
    page.locator("#name").fill("Pilz")
    assert act("pick").count() == 0
    act("back").click()
    act("library").click()
    mode.select_option("properties")
    act("dish-tab").last.click()
    act("dish-toggle").click()
    page.get_by_text("Aktiv (2)", exact=True).wait_for()
    act("dish-tab").first.click()
    page.set_viewport_size({"width": 340, "height": 800})
    assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
    act("back").click()
    dinner()
    page.locator("#name").fill("pilz")
    assert "Pilzrisotto" in act("pick").first.inner_text()
    page.locator("#name").fill("Spaghetti Bolognese")
    page.locator("[data-person]").last.uncheck()
    page.locator(".stars").first.locator("button").last.click()
    act("eaten").click()
    act("edit").first.wait_for()
    dinner()
    page.locator("#name").fill("spag")
    assert "Spaghetti Bolognese" in act("pick").first.inner_text()
    page.locator("#name").fill("Butter noodles")
    page.locator("[data-person]").first.uncheck()
    page.locator(".stars").last.locator("button").nth(2).click()
    act("eaten").click()
    act("edit").nth(1).wait_for()
    assert "Ada" in act("edit").first.inner_text()
    assert "Bo" in act("edit").last.inner_text()
    eaten = act("edit").first.inner_text()
    assert eaten.startswith("✓") and "Gegessen" not in eaten and "★" not in eaten
    act("stats").click()
    assert "5,0" in page.locator("summary").first.inner_text()
    assert "3,0" in page.locator("summary").nth(1).inner_text()
    act("back").click()
    act("settings").click()
    act("new-slot").click()
    page.locator('[data-prop="name"]').last.fill("Snack")
    act("apply").click()
    page.get_by_text("Snack", exact=True).first.wait_for()
    act("next").click()
    page.locator('[data-key^="2026-03-09"]').first.wait_for()
    act("today").click()
    act("edit").first.wait_for()
    act("library").click()
    act("category-page").click()
    act("cat-new").click()
    page.locator(".cat-name").last.fill("Weekend")
    page.locator(".cat-icon").last.fill("🍕")
    act("cat-rule").click()
    page.locator(".category-select").select_option(label="Weekend")
    page.locator(".rule-slot").nth(2).check()
    act("save-categories").click()
    page.locator("#dish-search").fill("Pilz")
    tags = page.locator('[data-field="categories"]')
    tags.evaluate_all("els=>{els[0].click();els.at(-1).click()}")
    mode.select_option("slots")
    page.locator('[data-field="slots"]').nth(2).check()
    mode.select_option("properties")
    for field, value in [("minutes", "25"), ("cents", "4,50"),
                         ("recipe", "https://example.org/recipe"), ("notes", "Test note")]:
        page.locator(f'[data-field="{field}"]').fill(value)
    page.locator('[data-field="notes"]').blur()
    page.get_by_text("Gespeichert", exact=True).wait_for()
    cost = page.locator('[data-field="cents"]')
    cost.fill("4,555")
    cost.blur()
    page.get_by_text("Bitte Minuten und Kosten prüfen.", exact=True).wait_for()
    assert cost.input_value() == "4,50"
    cost.fill("4,60")
    cost.blur()
    page.get_by_text("Gespeichert", exact=True).wait_for()
    mode.select_option("categories")
    tags.first.wait_for()
    assert tags.first.is_checked() and tags.last.is_checked()
    page.locator("#dish-search").fill("")
    page.get_by_text("Nach Kategorien filtern", exact=True).click()
    page.locator(".filter-tag").first.check()
    page.locator(".filter-tag").last.check()
    assert rows.count() == 1
    assert page.locator(".sheet").evaluate("""el=>{
        const th=el.querySelector('tbody th'), x=th.getBoundingClientRect().left;
        el.scrollLeft=500;
        return el.scrollLeft>0 && Math.abs(th.getBoundingClientRect().left-x)<1;
    }""")
    mode.select_option("ratings")
    assert page.locator(".score").count() == 4
    assert page.locator("tbody input").count() == 0
    assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
    act("back").click()
    page.get_by_text("Noch 1 offen", exact=True).wait_for()
    act("suggest").click()
    page.locator("#preview-goals").get_by_text("✓ Erfüllt", exact=True).wait_for()
    page.locator("label.box").filter(has_text="Pilzrisotto").locator(".pick").uncheck()
    page.locator("#preview-goals").get_by_text("Noch 1 offen", exact=True).wait_for()
    act("back").click()
    dinner()
    page.locator("#name").fill("Pilz")
    act("pick").first.click()
    assert page.locator("a.recipe").get_attribute("href") == "https://example.org/recipe"
    assert page.locator(".note").inner_text() == "Test note"
    act("planned").click()
    page.get_by_text("✓ Erfüllt", exact=True).wait_for()
    rice = page.locator(".meal").filter(has_text="Pilzrisotto")
    assert rice.locator(".tag").count() == 2 and "Weekend" not in rice.inner_text()
    assert rice.locator('[title="Weekend"]').inner_text() == "🍕"
    for width in [340, 900]:
        page.set_viewport_size({"width": width, "height": 800})
        assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
    act("library").click()
    page.locator(".batch summary").click()
    page.locator("#dish-names").fill("Brot\nSuppe\nSalat\nEintopf")
    act("dish-add").click()
    page.get_by_text("4 hinzugefügt", exact=False).wait_for()
    page.locator("#dish-search").fill("Brot")
    mode.select_option("rituals")
    page.locator("#ritual-slot").select_option(label="Abendessen")
    page.locator('[data-field="rituals"][value="7"]').check()
    mode.select_option("slots")
    page.locator("#dish-list .ritual").wait_for()
    act("back").click()
    page.locator('[data-date="2026-03-08"] .meal .ritual').wait_for()
    today = TODAY + timedelta(days=4)
    page.evaluate("""() => {
        const card = document.querySelector("ourmeals-card");
        const editor = card.constructor.getConfigElement();
        editor.hass = {language:"de"};
        editor.setConfig({title:"Weekly plan"});
        editor.addEventListener("config-changed", e=>card.setConfig(e.detail.config));
        document.body.append(editor);
    }""")
    select = page.locator('select[name="view"]')
    select.select_option("five_days")
    page.locator('.rolling [data-date="2026-03-12"]').wait_for()
    assert page.locator(".day").count() == 5
    assert act("next").count() == 0
    select.select_option("today_tomorrow")
    page.locator('.compact [data-date="2026-03-09"]').wait_for()
    assert page.locator(".day").count() == 2
    assert page.locator(".day").last.get_by_text("Kindergarten").count() == 1
    assert page.locator(".day").first.get_by_text("Mittagessen").count() == 1
    assert act("next").count() == 0
    page.locator(".meal").filter(has_text="Brot").click()
    act("cancelled").click()
    page.locator(".cancelled").wait_for()
    select.select_option("today")
    page.locator('[data-date="2026-03-09"]').wait_for(state="detached")
    assert page.locator(".day").count() == 1
    assert page.locator(".cancelled").inner_text() == "Brot"
    select.select_option("week")
    act("next").click()
    page.locator('[data-date="2026-03-15"] .meal .ritual').wait_for()
    assert page.locator(".day").count() == 7
    page.set_viewport_size({"width": 320, "height": 800})

    def switch(mode, days):
        button = f'.views [data-key="{mode}"]'
        page.locator(button).click()
        page.locator(button + '[aria-pressed=true]').wait_for()
        assert page.locator(".day").count() == days
        assert page.evaluate("document.body.scrollWidth <= window.innerWidth")

    switch("five_days", 5)
    assert page.locator(".day").first.get_attribute("data-date") == "2026-03-08"
    act("suggest").click()
    act("accept").wait_for()
    assert page.locator("#preview-goals .goals").count() == 2
    assert page.evaluate("""document.querySelector("ourmeals-card").picks.every(
        p=>p.date>="2026-03-08"&&p.date<="2026-03-12")""")
    act("back").click()
    switch("today", 1)
    assert page.locator(".day").get_attribute("data-date") == "2026-03-08"
    act("suggest").click()
    act("accept").wait_for()
    assert page.evaluate("""document.querySelector("ourmeals-card").picks.every(
        p=>p.date==="2026-03-08")""")
    act("back").click()
    switch("today_tomorrow", 2)
    act("suggest").click()
    act("accept").wait_for()
    assert page.locator("#preview-goals .goals").count() == 2
    assert page.evaluate("""new Set(document.querySelector("ourmeals-card").picks.map(
        p=>p.date)).size""") == 2
    act("accept").click()
    page.locator('.views [data-key="today_tomorrow"][aria-pressed=true]').wait_for()
    assert page.locator('[data-date="2026-03-09"] .meal').count() > 0
    switch("week", 7)
    assert page.locator(".cancelled").inner_text() == "Brot"
    assert not errors, errors


def gestures(page, db):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_default_timeout(5000)
    data = db.request(dict(action="view"), TODAY, (["Ada", "Bo"], True))
    dinner = data["slots"][-1]["id"]
    for name in ("Soup", "Bread"):
        data = db.request(dict(action="save", name=name, date=str(TODAY), slot=dinner,
                               status="planned", votes={data["people"][0]["id"]: None},
                               revision=data["revision"]), TODAY)
    page.expose_function("callStore", lambda msg: db.request(msg["command"], TODAY))
    page.set_content('<html><body style="font:15px sans-serif"></body></html>')
    page.add_script_tag(path=str(COMP / "www" / "ourmeals-card.js"))
    page.evaluate("""() => {
        const card = document.createElement('ourmeals-card');
        card.setConfig({view:"today_tomorrow"});
        document.body.append(card);
        card.hass = {user:{is_admin:true},states:{},language:'de',callWS:window.callStore};
    }""")
    soup = page.locator(".meal").filter(has_text="Soup")
    target = page.locator(f'[data-drop="2026-03-05|{dinner}"]')
    soup.drag_to(target)
    target.locator(".meal").wait_for()
    assert "Ada" in soup.inner_text()
    assert "Bread" in page.locator(".day").first.inner_text()

    def center(loc):
        box = loc.bounding_box()
        return dict(x=box["x"]+box["width"]/2, y=box["y"]+box["height"]/2)

    # Move back with a touch pointer on the handle.
    session = page.context.new_cdp_session(page)
    def touch(kind, *points):
        session.send("Input.dispatchTouchEvent", dict(type=kind, touchPoints=list(points)))

    start = center(soup.locator(".grip"))
    end = center(page.locator(f'[data-drop="{TODAY}|{dinner}"]'))
    touch("touchStart", start)
    touch("touchMove", dict(x=start["x"]+12, y=start["y"]))
    touch("touchMove", end)
    touch("touchEnd")
    target.locator(".meal").wait_for(state="detached")
    assert page.locator(".day").first.locator(".meal").count() == 2

    def shake():
        pos = center(soup)
        page.mouse.move(**pos)
        page.mouse.down()
        for delta in [50, -50, 50, -50]:
            page.mouse.move(pos["x"]+delta, pos["y"])
        page.locator(".float-meal.remove").wait_for()

    shake()
    page.keyboard.press("Escape")
    page.mouse.up()
    assert soup.is_visible()
    shake()
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.mouse.up()
    assert soup.is_visible()
    shake()
    page.once("dialog", lambda dialog: dialog.accept())
    page.mouse.up()
    soup.wait_for(state="detached")
    page.locator(".meal").click()
    page.once("dialog", lambda dialog: dialog.accept())
    page.locator('[data-act="delete-meal"]').click()
    page.locator(".day").first.wait_for()
    assert page.locator(".meal").count() == 0
    assert len(db.request(dict(action="export"), TODAY)["dishes"]) == 2
    assert not errors, errors


def tablet(page, db):
    """Measure a 1280 × 800 kiosk with outer dashboard margins and split dinners."""
    from datetime import date

    today = date(2027, 1, 2)
    data = db.request(dict(action="view"), today, (["Ada", "Bo", "Cy", "Dee", "Em"], True))
    school, _, dinner = data["slots"]
    dinner["days"] = list(range(1, 8))
    data = db.request(dict(action="settings", revision=data["revision"], people=data["people"],
                           slots=[school, dinner], rules=data["rules"]), today)
    people = [person["id"] for person in data["people"]]

    def put(offset, slot, name, group):
        nonlocal data
        day = date(2026, 12, 28) + timedelta(days=offset)
        data = db.request(dict(action="save", revision=data["revision"], date=str(day),
                               slot=slot["id"], name=name, votes=dict.fromkeys(group),
                               status="eaten" if day < today else "planned"), today)

    for name, group in [("Gemüsepfanne", people[:2]), ("Tomatensuppe", people[2:3]),
                        ("Kürbissuppe", people[3:])]:
        put(2, dinner, name, group)
    put(6, dinner, "Brot", people)
    for category in data["categories"][:2]:
        data = db.request(dict(action="dish_cells", revision=data["revision"],
                               ids=[d["id"] for d in data["dishes"]], field="categories",
                               key=category["id"], value=True), today)
    page.set_default_timeout(5000)
    page.expose_function("callStore", lambda msg: db.request(msg["command"], today))
    page.set_content("""<!doctype html><body style="margin:12px 32px;font:14px/22px Arial">
      <style>body{background:#121212;color:#eee;--card-background-color:#1d1d1d;
      --secondary-background-color:#272727;--primary-color:#009aca}</style></body>""")
    page.add_script_tag(path=str(COMP / "www" / "ourmeals-card.js"))
    page.evaluate("""() => {
        const c = document.createElement('ourmeals-card');
        c.setConfig({title:'ourMeals'});
        document.body.append(c);
        c.hass = {user:{is_admin:true},states:{},language:'de',callWS:window.callStore};
    }""")

    def measure(expected, days=7, slots=12):
        page.locator(".meal").nth(expected-1).wait_for()
        assert page.locator(".day").count() == days
        assert page.locator(".slot").count() == slots
        assert page.locator(".meal").count() == expected
        bounds = page.locator("ha-card").evaluate("""card => {
          const board = card.querySelector('.week-board');
          return [board.querySelector('.day').getBoundingClientRect().top,
                  card.getBoundingClientRect().bottom,document.documentElement.scrollWidth,
                  [...board.querySelectorAll('.slot,.meal')].every(el=>
                    el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().bottom<=innerHeight)];
        }""")
        print("Kiosk", expected, "entries: first row, card bottom, width, fits", bounds, flush=True)
        assert bounds[0] < 145 and bounds[1] <= 788 and bounds[2] <= 1280 and bounds[3], bounds

    measure(4)
    assert page.locator(".picker-toggle").count() == 0
    page.evaluate("document.querySelector('ourmeals-card').setConfig({dish_sidebar:'always'})")
    page.locator(".picker-toggle").click()
    assert page.locator(".pick-source").count() == 4
    page.locator(".picker-toggle").click()
    page.evaluate("document.querySelector('ourmeals-card').setConfig({})")
    for n in range(5):
        put(n, school, "Nudeln mit Tomatensauce", people[:2])
    for n in (0, 1, 3, 4, 5):
        put(n, dinner, "Kartoffeln mit Kräuterquark", people)
    page.evaluate("document.querySelector('ourmeals-card').load()")
    measure(14)
    for n in range(7, 10):
        put(n, school, "Nudeln mit Tomatensauce", people[:2])
        put(n, dinner, "Kartoffeln mit Kräuterquark", people)
    page.locator('.views [data-key="five_days"]').click()
    page.locator('.rolling [data-date="2027-01-06"]').wait_for()
    assert page.locator(".day").first.get_attribute("data-date") == "2027-01-02"
    measure(8, days=5, slots=8)
    page.locator('.views [data-key="week"]').click()
    page.locator('[data-date="2026-12-28"]').wait_for()
    page.evaluate("document.querySelector('ourmeals-card').setConfig({compact_week:false})")
    assert page.locator(".week-board").count() == 0
    assert page.locator(".day").count() == 7


def sidebar(page, db):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_default_timeout(5000)
    data = db.request(dict(action="view"), TODAY, (["Ada", "Bo"], True))

    def change(action, **args):
        nonlocal data
        data = db.request(dict(action=action, revision=data["revision"], **args), TODAY)

    dinner = data["slots"][-1]
    dinner["people"] = [data["people"][1]["id"]]
    change("settings", people=data["people"], slots=data["slots"], rules=data["rules"])
    change("add_dishes", names=["Pasta", "Pizza", "Brot", "Archiviert"])
    pasta, pizza, bread, archived = data["dishes"]
    change("archive_dish", id=archived["id"], archived=True)
    change("dish_cells", ids=[pasta["id"], pizza["id"]], field="categories",
           key=data["categories"][0]["id"], value=True)
    change("dish_cells", ids=[pasta["id"]], field="categories",
           key=data["categories"][1]["id"], value=True)
    change("dish_cells", ids=[pizza["id"]], field="slots", key=dinner["id"], value=True)
    change("save", name="Brot", date=str(TODAY), slot=dinner["id"], status="planned",
           votes={data["people"][0]["id"]: None})
    page.expose_function("callStore", lambda msg: db.request(msg["command"], TODAY))
    page.set_content('<!doctype html><body style="font:14px sans-serif"></body>')
    page.add_script_tag(path=str(COMP / "www" / "ourmeals-card.js"))
    page.evaluate("""() => {
        const c = document.createElement('ourmeals-card');
        c.setConfig({view:"five_days"});
        document.body.append(c);
        c.hass = {user:{is_admin:true},states:{},language:"de",callWS:window.callStore};
    }""")
    toggle = page.locator(".picker-toggle")
    toggle.click()
    dishes = page.locator(".pick-source")
    assert dishes.count() == 3 and "Brot" in dishes.last.inner_text()
    assert page.locator(".picker").bounding_box()["x"] > page.locator(".day").first.bounding_box()["x"]
    page.locator("#picker-sort").select_option("name")
    assert "Brot" in dishes.first.inner_text()
    page.locator("#picker-slot").select_option(label="Kindergarten")
    assert dishes.count() == 2
    page.locator("#picker-search").fill("paS")
    assert dishes.count() == 1
    page.locator('[data-act="picker-reset"]').click()
    page.locator(".picker summary").click()
    page.locator(".picker-tag").first.check()
    assert dishes.count() == 2
    page.locator(".picker-tag").nth(1).check()
    assert dishes.count() == 1
    page.locator(".picker summary").click()
    page.locator("#picker-search").fill("pas")
    target = page.locator(f'[data-drop="{TODAY}|{dinner["id"]}"]')
    dishes.drag_to(target)
    target.locator(".meal").nth(1).wait_for()
    assert "Bo" in target.locator(".meal").filter(has_text="Pasta").inner_text()
    assert page.locator("#picker-search").input_value() == "pas"
    assert page.locator(".picker-tag:checked").count() == 2
    assert dishes.count() == 1
    dishes.click()
    tomorrow = page.locator(f'[data-drop="2026-03-05|{dinner["id"]}"]')
    tomorrow.locator(".add").click()
    tomorrow.locator(".meal").wait_for()
    assert len(db.request(dict(action="export"), TODAY)["meals"]) == 3
    assert page.locator(".meal").count() == 3
    toggle.click()
    assert page.locator(".picker").count() == 0
    page.evaluate("""document.querySelector("ourmeals-card").setConfig(
        {view:"five_days",dish_sidebar:"never"})""")
    assert toggle.count() == 0
    assert not errors, errors


if __name__ == "__main__":
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        store = Store(Path(tmp) / "browser.sqlite3")
        store.request({"action": "view"}, TODAY, (["Ada", "Bo"], True))
        browser = pw.chromium.launch(channel='chrome' if which('google-chrome') else None)
        try:
            sidebar(browser.new_page(viewport={"width": 1440, "height": 960}),
                    Store(Path(tmp) / "sidebar.sqlite3"))
            tablet(browser.new_page(has_touch=True, viewport={"width": 1280, "height": 800}),
                   Store(Path(tmp) / "tablet.sqlite3"))
            smoke(browser.new_page(), store)
            gestures(browser.new_page(has_touch=True, viewport={"width": 390, "height": 950}),
                     Store(Path(tmp) / "gestures.sqlite3"))
        finally:
            browser.close()
