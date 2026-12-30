"""Household revision and today's meals for automations."""

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_time_change
from homeassistant.util import dt as dt_util

from .const import SIGNAL


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([Plan(entry)], True)


class Plan(SensorEntity):
    _attr_should_poll = False
    _attr_icon = "mdi:silverware-fork-knife"
    _attr_name = "ourMeals"
    _attr_suggested_object_id = "ourmeals"

    def __init__(self, entry):
        self._attr_unique_id = entry.entry_id
        self.store = entry.runtime_data

    async def async_added_to_hass(self):
        @callback
        def changed(*args):
            self.async_schedule_update_ha_state(True)

        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL, changed))
        self.async_on_remove(async_track_time_change(
            self.hass, changed, hour=0, minute=0, second=0
        ))

    async def async_update(self):
        data = await self.hass.async_add_executor_job(
            self.store.request, {"action": "view"}, dt_util.now().date()
        )
        dishes = {d["id"]: d["name"] for d in data["dishes"]}
        slots = {s["id"]: s for s in data["slots"]}
        meals = [
            {"slot": slots[m["slot"]]["name"], "time": slots[m["slot"]]["time"],
             "dish": dishes[m["dish"]], "status": m["status"]}
            for m in data["meals"] if m["date"] == data["today"]
        ]
        self._attr_native_value = data["revision"]
        self._attr_extra_state_attributes = {
            "date": data["today"], "meals": sorted(meals, key=lambda x: x["time"]),
            "pending": sum(m["status"] == "planned" for m in meals),
        }
