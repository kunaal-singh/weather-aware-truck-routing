from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta, timezone

from . import providers
from .errors import ProviderError
from .geo import sample_polyline
from .risk import Risk, evaluate_weather
from .scoring import recommend, summarize_checkpoints


def _checkpoint(route, sample, departure, interval, load):
    distance, lat, lon = sample
    eta = departure + timedelta(seconds=route["duration_seconds"] * distance / route["distance_miles"])
    try:
        weather = providers.get_weather(lat, lon, eta, departure)
        if weather is None:
            raise ProviderError("Forecast values are missing for this time and location.")
        risk = evaluate_weather(weather["wind_mph"], weather["rain_in_hr"], weather["snow_in_hr"], load)
        forecast = []
        for reading in weather["forecast"]:
            forecast_risk = evaluate_weather(reading["wind_mph"], reading["rain_in_hr"], reading["snow_in_hr"], load)
            forecast.append({**reading, "risk": int(forecast_risk), "risk_label": forecast_risk.name.lower()})
        return {"distance_from_origin_miles": round(distance, 1), "latitude": lat, "longitude": lon,
                "estimated_arrival_time": eta.astimezone(timezone.utc).isoformat(), **weather,
                "risk": int(risk), "risk_label": risk.name.lower(), "weather_status": "available", "weather_note": None,
                "forecast": forecast}
    except ProviderError as exc:
        return {"distance_from_origin_miles": round(distance, 1), "latitude": lat, "longitude": lon,
                "estimated_arrival_time": eta.astimezone(timezone.utc).isoformat(), "wind_mph": None,
                "rain_in_hr": None, "snow_in_hr": None, "risk": int(Risk.UNKNOWN), "risk_label": "unknown", "forecast": [],
                "weather_status": "unavailable", "weather_note": str(exc)}


def plan_trip(origin_text, destination_text, departure, load_weight_lb, interval):
    origin = providers.geocode(origin_text)
    destination = providers.geocode(destination_text)
    routes = providers.get_routes(origin, destination, load_weight_lb, departure)
    for route in routes:
        samples = sample_polyline(route["geometry"], interval)
        with ThreadPoolExecutor(max_workers=8) as pool:
            checkpoints = list(pool.map(lambda sample: _checkpoint(route, sample, departure, interval, load_weight_lb), samples))
        route.update({"name": f"Route {route['id'].split('-')[-1]}", "checkpoints": checkpoints,
                      "arrival_time": (departure + timedelta(seconds=route["duration_seconds"])).isoformat(),
                      "checkpoint_count": len(checkpoints)})
        route.update(summarize_checkpoints(checkpoints))
        route["distance_miles"] = round(route["distance_miles"], 1)
        route["duration_minutes"] = round(route["duration_seconds"] / 60)
        route["geometry"] = [{"latitude": lat, "longitude": lon} for lat, lon in route["geometry"]]
    recommended_id = recommend(routes)
    shortlisted = [route for route in routes if route["risk_miles"]["no_travel"] == 0]
    used_unsafe_fallback = not shortlisted
    if not shortlisted:
        shortlisted = routes
    assessed_shortlist = [route for route in shortlisted if route["average_risk"] is not None and route["unknown_checkpoints"] == 0]
    if assessed_shortlist:
        shortlisted = assessed_shortlist
    ordered = sorted(shortlisted, key=lambda route: (
        route["risk_miles"]["severe"], route["risk_miles"]["high"],
        route["average_risk"] if route["average_risk"] is not None else float("inf"),
        route["duration_seconds"],
    ))
    winner = next((route for route in routes if route["id"] == recommended_id), None)
    if winner and len(ordered) > 1:
        runner_up = ordered[1]
        if winner["risk_miles"]["severe"] != runner_up["risk_miles"]["severe"]:
            reason = f"fewest severe-risk miles ({winner['risk_miles']['severe']:.1f} vs {runner_up['risk_miles']['severe']:.1f})"
        elif winner["risk_miles"]["high"] != runner_up["risk_miles"]["high"]:
            reason = f"fewer high-risk miles ({winner['risk_miles']['high']:.1f} vs {runner_up['risk_miles']['high']:.1f}) after tying severe miles"
        elif winner["average_risk"] != runner_up["average_risk"]:
            reason = "lower average risk after tying severe and high-risk miles"
        else:
            reason = "shorter travel time after tying the risk measures"
    else:
        reason = "best available risk profile"
    if used_unsafe_fallback:
        reason = "All three routes include No Travel conditions; " + reason
    if winner and winner["unknown_checkpoints"]:
        reason += "; weather assessment is incomplete"
    for route in routes:
        route["recommended"] = route["id"] == recommended_id
        route["safety_status"] = (
            "unsafe" if route["risk_miles"]["no_travel"] > 0 else
            "assessment_incomplete" if route["unknown_checkpoints"] > 0 else "assessed"
        )
    return {"origin": origin, "destination": destination, "routes": routes, "recommended_route_id": recommended_id,
            "recommendation_note": f"{winner['name']} recommended for {reason}. Ranking compares severe-risk miles, high-risk miles, average risk, then travel time.",
            "weather_horizon_note": "Checkpoints outside the available forecast horizon are marked unknown."}

