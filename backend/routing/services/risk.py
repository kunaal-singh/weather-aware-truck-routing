from enum import IntEnum


class Risk(IntEnum):
    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4
    UNKNOWN = 5


def classify_wind(mph: float, load_weight_lb: float) -> Risk:
    if mph >= 55:
        return Risk.NO_TRAVEL
    if mph >= 45:
        return Risk.NO_TRAVEL if load_weight_lb > 30000 else Risk.SEVERE
    if mph >= 35:
        return Risk.SEVERE if load_weight_lb > 40000 else Risk.HIGH
    if mph >= 25:
        return Risk.MODERATE
    return Risk.LOW


def classify_rain(inches_per_hour: float) -> Risk:
    if inches_per_hour > 1.0:
        return Risk.NO_TRAVEL
    if inches_per_hour >= 0.5:
        return Risk.SEVERE
    if inches_per_hour >= 0.25:
        return Risk.HIGH
    if inches_per_hour >= 0.1:
        return Risk.MODERATE
    return Risk.LOW


def classify_snow(inches_per_hour: float) -> Risk:
    if inches_per_hour > 3.0:
        return Risk.NO_TRAVEL
    if inches_per_hour >= 2.0:
        return Risk.SEVERE
    if inches_per_hour >= 1.0:
        return Risk.HIGH
    if inches_per_hour >= 0.5:
        return Risk.MODERATE
    return Risk.LOW


def evaluate_weather(wind_mph, rain_in_hr, snow_in_hr, load_weight_lb) -> Risk:
    """Return the highest applicable risk; any missing input stays unknown."""
    if wind_mph is None or rain_in_hr is None or snow_in_hr is None:
        return Risk.UNKNOWN
    return max(
        classify_wind(wind_mph, load_weight_lb),
        classify_rain(rain_in_hr),
        classify_snow(snow_in_hr),
    )

