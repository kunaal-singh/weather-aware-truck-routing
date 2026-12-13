from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .serializers import RouteRequestSerializer
from .services.errors import ProviderError
from .services.planner import plan_trip
from .services import providers
from .services.risk import evaluate_weather
from .services.scoring import recommend


@api_view(["POST"])
def generate_routes(request):
    serializer = RouteRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    try:
        result = plan_trip(data["origin"], data["destination"], data["departure_time"], data["load_weight_lb"], data["checkpoint_interval_miles"])
    except ProviderError as exc:
        return Response({"error": {"code": "provider_unavailable", "message": str(exc)}}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    return Response(result)


@api_view(["POST"])
def calculate_risk(request):
    required = ("wind_mph", "rain_in_hr", "snow_in_hr", "load_weight_lb")
    if any(key not in request.data for key in required):
        return Response({"error": {"code": "invalid_input", "message": f"Required fields: {', '.join(required)}."}}, status=400)
    try:
        risk = evaluate_weather(*(float(request.data[key]) for key in required))
    except (TypeError, ValueError):
        return Response({"error": {"code": "invalid_input", "message": "Weather values and load must be numeric."}}, status=400)
    return Response({"risk": risk.name.lower(), "risk_value": int(risk)})


@api_view(["POST"])
def checkpoint_weather(request):
    required = ("latitude", "longitude", "estimated_arrival_time", "load_weight_lb")
    if any(key not in request.data for key in required):
        return Response({"error": {"code": "invalid_input", "message": f"Required fields: {', '.join(required)}."}}, status=400)
    try:
        latitude = float(request.data["latitude"])
        longitude = float(request.data["longitude"])
        load = float(request.data["load_weight_lb"])
        if not -90 <= latitude <= 90 or not -180 <= longitude <= 180 or not 0 <= load <= 200000:
            raise ValueError
        from django.utils.dateparse import parse_datetime
        arrival = parse_datetime(request.data["estimated_arrival_time"])
        if arrival is None:
            raise ValueError
        import datetime
        if arrival.tzinfo is None:
            arrival = arrival.replace(tzinfo=datetime.timezone.utc)
    except (TypeError, ValueError):
        return Response({"error": {"code": "invalid_input", "message": "Coordinates, load, or arrival time are invalid."}}, status=400)
    try:
        weather = providers.get_weather(latitude, longitude, arrival)
    except ProviderError as exc:
        return Response({"weather_status": "unavailable", "risk": "unknown", "weather_note": str(exc)}, status=200)
    if weather is None:
        return Response({"weather_status": "unavailable", "risk": "unknown", "weather_note": "Forecast values are missing for this time and location."})
    risk = evaluate_weather(weather["wind_mph"], weather["rain_in_hr"], weather["snow_in_hr"], load)
    return Response({"weather_status": "available", **weather, "risk": risk.name.lower(), "risk_value": int(risk)})


@api_view(["POST"])
def recommend_route(request):
    routes = request.data.get("routes")
    if not isinstance(routes, list) or len(routes) != 3:
        return Response({"error": {"code": "invalid_input", "message": "Exactly three routes are required."}}, status=400)
    required = {"id", "risk_miles", "average_risk", "duration_seconds", "unknown_checkpoints"}
    if any(not isinstance(route, dict) or not required.issubset(route) for route in routes):
        return Response({"error": {"code": "invalid_input", "message": "Each route must include risk_miles, average_risk, duration_seconds, and unknown_checkpoints."}}, status=400)
    try:
        selected = recommend(routes)
    except (KeyError, TypeError, ValueError):
        return Response({"error": {"code": "invalid_input", "message": "Route risk summaries are malformed."}}, status=400)
    return Response({"recommended_route_id": selected})

