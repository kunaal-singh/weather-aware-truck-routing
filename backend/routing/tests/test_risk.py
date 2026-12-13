from django.test import SimpleTestCase

from routing.services.risk import Risk, classify_rain, classify_snow, classify_wind, evaluate_weather


class WindThresholdTests(SimpleTestCase):
    def test_wind_boundaries(self):
        self.assertEqual(classify_wind(24.99, 10000), Risk.LOW)
        self.assertEqual(classify_wind(25, 10000), Risk.MODERATE)
        self.assertEqual(classify_wind(34.99, 10000), Risk.MODERATE)
        self.assertEqual(classify_wind(35, 10000), Risk.HIGH)
        self.assertEqual(classify_wind(44.99, 10000), Risk.HIGH)
        self.assertEqual(classify_wind(45, 30000), Risk.SEVERE)
        self.assertEqual(classify_wind(54.99, 30000), Risk.SEVERE)
        self.assertEqual(classify_wind(55, 0), Risk.NO_TRAVEL)

    def test_load_dependent_wind_rules(self):
        self.assertEqual(classify_wind(45, 30000.01), Risk.NO_TRAVEL)
        self.assertEqual(classify_wind(35, 40000), Risk.HIGH)
        self.assertEqual(classify_wind(35, 40000.01), Risk.SEVERE)


class PrecipitationThresholdTests(SimpleTestCase):
    def test_rain_boundaries(self):
        self.assertEqual(classify_rain(0.0999), Risk.LOW)
        self.assertEqual(classify_rain(0.1), Risk.MODERATE)
        self.assertEqual(classify_rain(0.2499), Risk.MODERATE)
        self.assertEqual(classify_rain(0.25), Risk.HIGH)
        self.assertEqual(classify_rain(0.5), Risk.SEVERE)
        self.assertEqual(classify_rain(1.0), Risk.SEVERE)
        self.assertEqual(classify_rain(1.0001), Risk.NO_TRAVEL)

    def test_snow_boundaries(self):
        self.assertEqual(classify_snow(0.4999), Risk.LOW)
        self.assertEqual(classify_snow(0.5), Risk.MODERATE)
        self.assertEqual(classify_snow(1.0), Risk.HIGH)
        self.assertEqual(classify_snow(2.0), Risk.SEVERE)
        self.assertEqual(classify_snow(3.0), Risk.SEVERE)
        self.assertEqual(classify_snow(3.0001), Risk.NO_TRAVEL)

    def test_highest_risk_wins_and_missing_data_stays_unknown(self):
        self.assertEqual(evaluate_weather(10, 1.1, 0, 1000), Risk.NO_TRAVEL)
        self.assertEqual(evaluate_weather(10, None, 0, 1000), Risk.UNKNOWN)
