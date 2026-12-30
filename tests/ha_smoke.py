"""Exercise setup, config flow, storage and unload in a disposable HA container."""

import asyncio
from pathlib import Path
import shutil
import tempfile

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
        assert await manager.async_unload(entry.entry_id)
    finally:
        await hass.async_stop()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        with asyncio.Runner(loop_factory=runner.create_event_loop) as loop:
            loop.run(run(folder))
