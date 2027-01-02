"""Local meal planner and authenticated dashboard API."""

from pathlib import Path
import sqlite3

from homeassistant.auth.permissions.const import POLICY_CONTROL, POLICY_READ
from homeassistant.components import frontend, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.exceptions import ConfigEntryNotReady
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util import dt as dt_util

from .const import DOMAIN, SIGNAL, VERSION, vol
from .model import Invalid
from .storage import Store

URL = "/ourmeals-static/ourmeals-card.js"


async def async_setup(hass, config):
    path = str(Path(__file__).parent / "www" / "ourmeals-card.js")
    icon = str(Path(__file__).parent / "brand" / "icon.png")
    await hass.http.async_register_static_paths([
        StaticPathConfig(URL, path, False),
        StaticPathConfig("/ourmeals-static/icon.png", icon, False),
    ])
    frontend.add_extra_js_url(hass, f"{URL}?v={VERSION}")
    websocket_api.async_register_command(hass, handle_request)
    return True


async def async_setup_entry(hass, entry):
    store = Store(hass.config.path("ourmeals.sqlite3"))
    try:
        await hass.async_add_executor_job(
            store.request, {"action": "view"}, dt_util.now().date(),
            (entry.data["people"], hass.config.language.startswith("de")),
        )
    except sqlite3.Error as err:
        raise ConfigEntryNotReady("Cannot open ourMeals database") from err
    entry.runtime_data = store
    await hass.config_entries.async_forward_entry_setups(entry, [Platform.SENSOR])
    hass.data[DOMAIN] = entry
    return True


async def async_unload_entry(hass, entry):
    if await hass.config_entries.async_unload_platforms(entry, [Platform.SENSOR]):
        hass.data.pop(DOMAIN, None)
        return True
    return False


@websocket_api.websocket_command({
    vol.Required("type"): "ourmeals/request",
    vol.Required("command"): dict,
})
@websocket_api.async_response
async def handle_request(hass, connection, msg):
    cmd = msg["command"]
    action = cmd.get("action")
    if action not in ("view", "suggest", "settings", "export", "import", "save", "delete", "accept",
                      "add_dishes", "rename_dish", "archive_dish", "dish_details", "dish_cells", "categories"):
        connection.send_error(msg["id"], "invalid", "Unknown action")
        return
    entry = hass.data.get(DOMAIN)
    if entry is None:
        connection.send_error(msg["id"], "offline", "ourMeals is not loaded")
        return
    user = connection.user
    entity = er.async_get(hass).async_get_entity_id("sensor", DOMAIN, entry.entry_id)
    write = action not in ("view", "suggest", "export")
    if not user.is_admin and (
        action in ("settings", "import", "export", "categories") or not entity
        or not user.permissions.check_entity(entity, POLICY_READ)
        or (write and not user.permissions.check_entity(entity, POLICY_CONTROL))
    ):
        connection.send_error(msg["id"], "denied", "Access denied")
        return
    try:
        response = await hass.async_add_executor_job(
            entry.runtime_data.request, cmd, dt_util.now().date()
        )
    except Invalid as err:
        connection.send_error(msg["id"], str(err), "Request rejected")
        return
    except (ValueError, KeyError, TypeError, AttributeError, OverflowError, IndexError):
        connection.send_error(msg["id"], "invalid", "Invalid meal data")
        return
    except sqlite3.Error:
        connection.send_error(msg["id"], "database", "Database unavailable")
        return
    if write:
        async_dispatcher_send(hass, SIGNAL)
    connection.send_result(msg["id"], response)
