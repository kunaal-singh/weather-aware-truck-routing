RISK_LABELS = {0: "low", 1: "moderate", 2: "high", 3: "severe", 4: "no_travel", 5: "unknown"}


def summarize_checkpoints(checkpoints):
    miles = {"low": 0.0, "moderate": 0.0, "high": 0.0, "severe": 0.0, "no_travel": 0.0, "unknown": 0.0}
    weighted_risk, assessed_miles = 0.0, 0.0
    previous = 0.0
    for checkpoint in checkpoints:
        distance = max(0.0, checkpoint["distance_from_origin_miles"] - previous)
        previous = checkpoint["distance_from_origin_miles"]
        risk = checkpoint["risk"]
        label = RISK_LABELS[risk]
        miles[label] += distance
        if risk != 5:
            weighted_risk += risk * distance
            assessed_miles += distance
    return {
        "risk_miles": {key: round(value, 1) for key, value in miles.items()},
        "average_risk": round(weighted_risk / assessed_miles, 3) if assessed_miles else None,
        "unknown_checkpoints": sum(checkpoint["risk"] == 5 for checkpoint in checkpoints),
    }


def recommend(routes):
    """Exclude unsafe options when a non-unsafe alternative exists; apply the required tuple."""
    candidates = [route for route in routes if route["risk_miles"]["no_travel"] == 0]
    if not candidates:
        candidates = list(routes)
    assessed = [route for route in candidates if route["average_risk"] is not None and route["unknown_checkpoints"] == 0]
    if assessed:
        candidates = assessed
    if not candidates:
        return None
    winner = min(candidates, key=lambda route: (
        route["risk_miles"]["severe"], route["risk_miles"]["high"],
        route["average_risk"] if route["average_risk"] is not None else float("inf"),
        route["duration_seconds"],
    ))
    return winner["id"]

