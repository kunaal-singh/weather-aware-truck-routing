import math


EARTH_RADIUS_MILES = 3958.7613


def distance_miles(a, b):
    lat1, lon1 = map(math.radians, a)
    lat2, lon2 = map(math.radians, b)
    dlat, dlon = lat2 - lat1, lon2 - lon1
    hav = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * EARTH_RADIUS_MILES * math.asin(math.sqrt(hav))


def sample_polyline(points, interval_miles):
    """Return regularly spaced points as (distance from start, lat, lon)."""
    if len(points) < 2:
        return []
    cumulative = [0.0]
    for left, right in zip(points, points[1:]):
        cumulative.append(cumulative[-1] + distance_miles(left, right))
    total = cumulative[-1]
    targets = [float(m) for m in range(interval_miles, int(total), interval_miles)]
    if not targets or targets[-1] < total - min(interval_miles * 0.25, 2):
        targets.append(total)
    result = []
    seg = 0
    for target in targets:
        while seg < len(cumulative) - 2 and cumulative[seg + 1] < target:
            seg += 1
        span = cumulative[seg + 1] - cumulative[seg]
        portion = 0 if span == 0 else (target - cumulative[seg]) / span
        a, b = points[seg], points[seg + 1]
        result.append((target, a[0] + (b[0] - a[0]) * portion, a[1] + (b[1] - a[1]) * portion))
    return result

