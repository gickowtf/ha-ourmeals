"""Onboarding for one household."""

import voluptuous as vol

from homeassistant import config_entries

from .const import DOMAIN
from .model import Invalid, index, initial


class OurMealsConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        errors = {}
        if user_input is not None:
            names = [name.strip() for name in user_input["people"].split(",") if name.strip()]
            try:
                if not names or not index(initial(names, False)["people"]):
                    raise Invalid()
            except Invalid:
                errors["people"] = "names"
            else:
                return self.async_create_entry(title="ourMeals", data={"people": names})
        return self.async_show_form(
            step_id="user", data_schema=vol.Schema({vol.Required("people"): str}),
            errors=errors,
        )
