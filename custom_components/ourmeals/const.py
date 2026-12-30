"""ourMeals constants."""

DOMAIN = "ourmeals"
VERSION = "0.1.0"
SIGNAL = "ourmeals_changed"

# HA releases use either probatio or its predecessor voluptuous.
try:
    import probatio as vol
except ImportError:
    import voluptuous as vol
