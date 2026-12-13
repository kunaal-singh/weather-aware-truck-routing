from datetime import datetime, timedelta, timezone

import requests
from django.conf import settings

from .errors import ProviderError

TIMEOUT = 18


def _provider_json(url, params=None, name="Provider", *, method="GET", json_body=None, headers=None):
    try:
        request_headers = {"User-Agent": "NorthstarWeatherRouting/1.0", **(headers or {})}
        response = requests.request(
            method, url, params=params, json=json_body, timeout=TIMEOUT, headers=request_headers
        )
        response.raise_for_status()
        return response.json()
    except requests.HTTPError as exc:
        status_code = exc.response.status_code if exc.response is not None else "unknown"
        detail = ""
        if exc.response is not None:
            try:
                body = exc.response.json()
                error = body.get("error", {}) if isinstance(body, dict) else {}
                detail = error.get("message", "") if isinstance(error, dict) else str(error)
                detail = detail or (body.get("message", "") if isinstance(body, dict) else "")
            except ValueError:
                detail = ""
        if detail:
            detail = " ".join(str(detail).split())[:400]
            message = f"{name} rejected the request (HTTP {status_code}): {detail}"
        else:
            message = f"{name} rejected the request (HTTP {status_code}). Check the location, route distance, API key, and service limits."
        raise ProviderError(message) from exc
    except (requests.RequestException, ValueError) as exc:
        raise ProviderError(f"{name} is temporarily unavailable.") from exc


def geocode(query):
    if not settings.ORS_API_KEY:
        raise ProviderError("ORS_API_KEY is not configured. Add your OpenRouteService key to backend/.env, then restart Django.")
    data = _provider_json(
        settings.ORS_GEOCODING_URL,
        {"text": query, "size": 1, "api_key": settings.ORS_API_KEY},
        "OpenRouteService geocoding",
    )
    features = data.get("features", [])
    if not features:
        raise ProviderError(f"No location was found for '{query}'.")
    feature = features[0]
    try:
        lon, lat = feature["geometry"]["coordinates"][:2]
    except (KeyError, TypeError, ValueError) as exc:
        raise ProviderError("OpenRouteService returned invalid geocoding coordinates.") from exc
    properties = feature.get("properties", {})
    return {"lat": lat, "lon": lon, "label": properties.get("label") or properties.get("name") or query}


def get_routes(origin, destination, load_weight_lb, departure_time):
    if not settings.ORS_API_KEY:
        raise ProviderError("ORS_API_KEY is not configured. Add your OpenRouteService key to backend/.env, then restart Django.")
    payload = {
        "coordinates": [
            [origin["lon"], origin["lat"]],
            [destination["lon"], destination["lat"]],
        ],
        "preference": "fastest",
        "units": "m",
        "alternative_routes": {"target_count": 3, "share_factor": 0.6, "weight_factor": 1.4},
        "options": {"vehicle_type": "hgv"},
    }
    data = _provider_json(
        settings.ORS_DIRECTIONS_URL,
        name="OpenRouteService routing",
        method="POST",
        json_body=payload,
        headers={"Authorization": settings.ORS_API_KEY, "Content-Type": "application/json"},
    )
    routes = data.get("features", [])
    if len(routes) != 3:
        raise ProviderError(f"OpenRouteService returned {len(routes)} routes; exactly 3 are required. Try another trip. Its hosted alternatives service is limited to trips of 100 km or less.")
    parsed = []
    for index, route in enumerate(routes):
        try:
            coords = [(point[1], point[0]) for point in route["geometry"]["coordinates"]]
            summary = route["properties"]["summary"]
            parsed.append({"id": f"route-{index + 1}", "geometry": coords,
                           "distance_miles": summary["distance"] / 1609.344,
                           "duration_seconds": summary["duration"]})
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            raise ProviderError("OpenRouteService returned a route with invalid geometry or summary data.") from exc
    return parsed


def get_weather(lat, lon, at_time, forecast_start=None):
    instant = at_time.astimezone(timezone.utc)
    start = (forecast_start or at_time).astimezone(timezone.utc)
    date = start.date().isoformat()
    end_date = (start + timedelta(hours=48)).date().isoformat()
    data = _provider_json(settings.OPEN_METEO_FORECAST_URL, {
        "latitude": lat, "longitude": lon, "hourly": "wind_speed_10m,rain,snowfall",
        "wind_speed_unit": "mph", "timezone": "UTC", "start_date": date, "end_date": end_date,
    }, "Open-Meteo")
    hourly = data.get("hourly", {})
    times = hourly.get("time", [])
    if not times:
        return None
    parsed_times = [datetime.fromisoformat(value).replace(tzinfo=timezone.utc) for value in times]
    index = min(range(len(times)), key=lambda i: abs((instant - parsed_times[i]).total_seconds()))
    winds = hourly.get("wind_speed_10m", [None] * len(times))
    rains = hourly.get("rain", [None] * len(times))
    snows = hourly.get("snowfall", [None] * len(times))
    wind, rain, snow = winds[index], rains[index], snows[index]
    if wind is None or rain is None or snow is None:
        return None
    forecast = []
    for hour in range(49):
        target = start + timedelta(hours=hour)
        i = min(range(len(parsed_times)), key=lambda item: abs((target - parsed_times[item]).total_seconds()))
        values = (winds[i], rains[i], snows[i])
        forecast.append({"hour": hour, "wind_mph": float(values[0]) if values[0] is not None else None,
                         "rain_in_hr": float(values[1]) / 25.4 if values[1] is not None else None,
                         "snow_in_hr": float(values[2]) / 2.54 if values[2] is not None else None})
    return {"wind_mph": float(wind), "rain_in_hr": float(rain) / 25.4,
            "snow_in_hr": float(snow) / 2.54, "forecast": forecast}

