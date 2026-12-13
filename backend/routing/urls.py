from django.urls import path
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .views import calculate_risk, checkpoint_weather, generate_routes, recommend_route


@api_view(["GET"])
def health(request):
    return Response({"status": "ok", "service": "weather-aware-truck-routing"})


urlpatterns = [
    path("health/", health, name="health"),
    path("routes/generate/", generate_routes, name="generate-routes"),
    path("weather/checkpoint/", checkpoint_weather, name="checkpoint-weather"),
    path("risks/calculate/", calculate_risk, name="calculate-risk"),
    path("recommendations/", recommend_route, name="recommend-route"),
]

