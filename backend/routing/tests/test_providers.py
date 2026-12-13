from datetime import datetime, timezone
from unittest.mock import patch

import requests
from django.test import SimpleTestCase, override_settings

from routing.services.errors import ProviderError
from routing.services.providers import _provider_json, geocode, get_routes


@override_settings(
    ORS_API_KEY="test-ors-key",
    ORS_GEOCODING_URL="https://api.heigit.org/pelias/v1/search",
    ORS_DIRECTIONS_URL="https://api.heigit.org/openrouteservice/v2/directions/driving-hgv/geojson",
)
class OpenRouteServiceProviderTests(SimpleTestCase):
    @patch("routing.services.providers._provider_json")
    def test_geocode_reads_pelias_feature_coordinates(self, provider_json):
        provider_json.return_value = {
            "features": [{
                "geometry": {"coordinates": [-87.6298, 41.8781]},
                "properties": {"label": "Chicago, Illinois, USA"},
            }]
        }

        result = geocode("Chicago")

        self.assertEqual(result, {"lat": 41.8781, "lon": -87.6298, "label": "Chicago, Illinois, USA"})
        provider_json.assert_called_once_with(
            "https://api.heigit.org/pelias/v1/search",
            {"text": "Chicago", "size": 1, "api_key": "test-ors-key"},
            "OpenRouteService geocoding",
        )

    @patch("routing.services.providers._provider_json")
    def test_routes_post_hgv_geojson_and_parse_three_alternatives(self, provider_json):
        provider_json.return_value = {"features": [
            {
                "geometry": {"coordinates": [[-87.6, 41.8], [-87.5, 41.9]]},
                "properties": {"summary": {"distance": 1609.344, "duration": 600}},
            }
            for _ in range(3)
        ]}

        routes = get_routes(
            {"lat": 41.8, "lon": -87.6},
            {"lat": 41.9, "lon": -87.5},
            12000,
            datetime(2026, 12, 13, tzinfo=timezone.utc),
        )

        self.assertEqual(len(routes), 3)
        self.assertEqual(routes[0]["geometry"], [(41.8, -87.6), (41.9, -87.5)])
        self.assertEqual(routes[0]["distance_miles"], 1.0)
        call = provider_json.call_args
        self.assertEqual(call.args[0], "https://api.heigit.org/openrouteservice/v2/directions/driving-hgv/geojson")
        self.assertEqual(call.kwargs["method"], "POST")
        self.assertEqual(call.kwargs["headers"]["Authorization"], "test-ors-key")
        self.assertEqual(call.kwargs["json_body"]["coordinates"], [[-87.6, 41.8], [-87.5, 41.9]])
        self.assertEqual(call.kwargs["json_body"]["alternative_routes"]["target_count"], 3)

    @patch("routing.services.providers._provider_json")
    def test_fewer_than_three_routes_is_an_error(self, provider_json):
        provider_json.return_value = {"features": []}

        with self.assertRaisesMessage(ProviderError, "returned 0 routes; exactly 3 are required"):
            get_routes({"lat": 0, "lon": 0}, {"lat": 1, "lon": 1}, 1000, datetime.now(timezone.utc))


class MissingOpenRouteServiceKeyTests(SimpleTestCase):
    @override_settings(ORS_API_KEY="")
    def test_geocoding_reports_missing_ors_key(self):
        with self.assertRaisesMessage(ProviderError, "ORS_API_KEY is not configured"):
            geocode("Chicago")


class ProviderErrorDetailsTests(SimpleTestCase):
    @patch("routing.services.providers.requests.request")
    def test_provider_error_includes_api_detail(self, request):
        response = requests.Response()
        response.status_code = 400
        response._content = b'{"error":{"message":"Alternative route distance exceeds 100000 meters"}}'
        request.return_value = response

        with self.assertRaisesMessage(ProviderError, "Alternative route distance exceeds 100000 meters"):
            _provider_json("https://example.test", name="OpenRouteService routing", method="POST")
