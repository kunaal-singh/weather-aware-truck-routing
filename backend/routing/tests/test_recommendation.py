from django.test import SimpleTestCase

from routing.services.scoring import recommend


def route(identifier, severe=0, high=0, average=0, duration=3600, no_travel=0, unknown=0):
    return {"id": identifier, "risk_miles": {"severe": severe, "high": high, "no_travel": no_travel},
            "average_risk": average, "duration_seconds": duration, "unknown_checkpoints": unknown}


class RecommendationTests(SimpleTestCase):
    def test_severe_miles_beat_shorter_duration(self):
        self.assertEqual(recommend([route("short", severe=5, duration=100), route("safe", severe=0, duration=1000), route("other", severe=2, duration=500)]), "safe")

    def test_lexicographic_tie_break_order(self):
        self.assertEqual(recommend([route("more-high", high=4, average=0), route("less-high", high=3, average=3), route("other", high=5)]), "less-high")
        self.assertEqual(recommend([route("avg-high", average=1, duration=10000), route("avg-low", average=0.5, duration=20000), route("other", average=2)]), "avg-low")
        self.assertEqual(recommend([route("slow", average=1, duration=200), route("fast", average=1, duration=100), route("other", average=2)]), "fast")

    def test_no_travel_route_cannot_win_against_safe_alternative(self):
        self.assertEqual(recommend([route("unsafe", no_travel=1), route("safe", severe=8), route("safer", severe=2)]), "safer")

    def test_assessed_route_preferred_over_unknown_route(self):
        self.assertEqual(recommend([route("unknown", unknown=2), route("assessed", average=3), route("also-unknown", unknown=1)]), "assessed")
