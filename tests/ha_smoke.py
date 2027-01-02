"""Exercise setup, config flow, storage and unload in a disposable HA container."""

import asyncio
from datetime import date
from pathlib import Path
import shutil
import tempfile
from types import SimpleNamespace

from homeassistant import bootstrap, runner
from homeassistant.config_entries import SOURCE_USER


async def run(folder):
    home = Path(folder)
    shutil.copytree(Path(__file__).resolve().parents[1] / "custom_components",
                    home / "custom_components", ignore=shutil.ignore_patterns("__pycache__"))
    (home / "configuration.yaml").write_text(
        "homeassistant:\n  name: Test\n  time_zone: Europe/Berlin\n"
        "  latitude: 0\n  longitude: 0\n  elevation: 0\n  unit_system: metric\n"
        "frontend:\nhttp:\n  server_host: 127.0.0.1\n"
    )
    hass = await bootstrap.async_setup_hass(runner.RuntimeConfig(folder, skip_pip=True))
    assert hass is not None
    try:
        await hass.async_start()
        manager = hass.config_entries
        result = await manager.flow.async_init("ourmeals", context={"source": SOURCE_USER})
        assert result["type"] == "form", result
        result = await manager.flow.async_configure(result["flow_id"], {"people": "Ada, Bo"})
        assert result["type"] == "create_entry", result
        entry = result["result"]
        await hass.async_block_till_done()
        print("Entry state", entry.state, flush=True)
        assert entry.state.value == "loaded", entry.state
        entity = hass.states.get("sensor.ourmeals")
        print("Plan sensor", entity, flush=True)
        assert entity is not None and entity.state == "1"
        assert (home / "ourmeals.sqlite3").is_file()
        from custom_components.ourmeals import handle_request

        async def send(command):
            result = asyncio.get_running_loop().create_future()
            connection = SimpleNamespace(
                user=SimpleNamespace(is_admin=True),
                send_result=lambda _, value: result.set_result(value),
                send_error=lambda _, code, text: result.set_exception(ValueError(code, text)),
            )
            handle_request(hass, connection, {"type": "ourmeals/request", "id": 1,
                                             "command": command})
            return await asyncio.wait_for(result, 10)

        data = await send({"action": "view"})
        await send(dict(action="save", name="Soup", date=data["today"],
                        revision=data["revision"], slot=data["slots"][-1]["id"],
                        votes={data["people"][0]["id"]: 5}, status="eaten"))
        await hass.async_block_till_done()
        entity = hass.states.get("sensor.ourmeals")
        assert entity.state == "2" and entity.attributes["meals"][0]["dish"] == "Soup"
        data = await send(dict(action="add_dishes", revision=2, names=["Pie", "soup"]))
        assert data["report"]["added"] == 1
        key = data["dishes"][0]["id"]
        await send(dict(action="rename_dish", revision=3, id=key, name="Broth"))
        await hass.async_block_till_done()
        assert hass.states.get("sensor.ourmeals").attributes["meals"][0]["dish"] == "Broth"
        data = await send(dict(action="archive_dish", revision=4, id=key, archived=True))
        assert data["stats"][key]["average"] == 5
        cat = data["categories"][0]["id"]
        rule = dict(category=cat, kind="min", target=1, days=list(range(1,8)), slots=[])
        data = await send(dict(action="categories", revision=5, weekly=[rule],
                               categories=data["categories"], sources=[]))
        assert data["counts"] == [0]
        data = await send(dict(action="dish_details", revision=6, id=key,
                               details=dict(categories=[cat], slots=[], auto=True,
                                            minutes=20, cents=450, recipe="", notes="")))
        assert data["counts"] == [1] and data["stats"][key]["average"] == 5
        data = await send(dict(action="dish_details", revision=7, id=data["dishes"][1]["id"],
                               details=dict(categories=[], slots=[], auto=False, minutes=None,
                                            cents=None, recipe="", notes=""),
                               rituals=[dict(slot=data["slots"][-1]["id"],
                                             day=date.fromisoformat(data["today"]).isoweekday())]))
        await hass.async_block_till_done()
        entity = hass.states.get("sensor.ourmeals")
        assert entity.attributes["pending"] == 1
        assert any(m["dish"] == "Pie" for m in entity.attributes["meals"])
        compact = await send(dict(action="view", view="today"))
        assert len(compact["meals"]) == 2
        assert any(m.get("ritual") for m in compact["meals"])
        changed = await send(dict(action="dish_cells", revision=compact["revision"],
                                  ids=[d["id"] for d in compact["dishes"]],
                                  field="categories", key=cat, value=True))
        assert all(cat in d["categories"] for d in changed["dishes"])
        item = next(m for m in changed["meals"] if m.get("ritual"))
        await send(dict(action="delete", revision=changed["revision"],
                        id=item["id"], date=item["date"]))
        await hass.async_block_till_done()
        assert hass.states.get("sensor.ourmeals").attributes["pending"] == 0
        print("WebSocket smoke test passed")
        assert await manager.async_unload(entry.entry_id)
    finally:
        await hass.async_stop()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        with asyncio.Runner(loop_factory=runner.create_event_loop) as loop:
            loop.run(run(folder))
