"""Exercise the actual card against a temporary store and a simulated HA transport."""

from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from test_store import COMP, Store, TODAY


def smoke(page, db):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.expose_function("callStore", lambda msg: db.request(msg["command"], TODAY))
    page.set_content('<html lang="de"><body style="font:15px sans-serif"></body></html>')
    page.add_script_tag(path=str(COMP / "www" / "ourmeals-card.js"))
    page.evaluate("""() => {
        const card = document.createElement('ourmeals-card');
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
    dinner()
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
    act("stats").click()
    assert "5,0" in page.locator("summary").first.inner_text()
    assert "3,0" in page.locator("summary").last.inner_text()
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
    for width in [340, 900]:
        page.set_viewport_size({"width": width, "height": 800})
        assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
    assert not errors, errors


if __name__ == "__main__":
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        store = Store(Path(tmp) / "browser.sqlite3")
        store.request({"action": "view"}, TODAY, (["Ada", "Bo"], True))
        browser = pw.chromium.launch(channel='chrome' if which('google-chrome') else None)
        try:
            smoke(browser.new_page(), store)
        finally:
            browser.close()
