import type { TripRequest } from './client'
import type { Checkpoint, PlanResult, RouteSummary, RiskLabel } from '../types'

// Deliberately synthetic and only enabled by the explicit VITE_DEMO_MODE flag.
export function createDemoPlan(trip: TripRequest): PlanResult {
  const departure = new Date(trip.departure_time)
  const start = { lat: 41.8781, lon: -87.6298 }
  const end = { lat: 39.7392, lon: -104.9903 }
  const offsets = [0, 0.65, 1, 1.5, 2, 2.25, 3, 3.4, 4]
  const variants = [[0, 0], [1.8, 3], [-1.5, -2.5]]
  const routes: RouteSummary[] = variants.map(([latBend, lonBend], routeIndex) => {
    const distance = [1006, 1048, 1092][routeIndex]
    const duration = [15.1, 16.2, 17.4][routeIndex] * 3600
    const checkpoints: Checkpoint[] = []
    const count = Math.ceil(distance / trip.checkpoint_interval_miles)
    for (let i = 1; i <= count; i++) {
      const miles = Math.min(i * trip.checkpoint_interval_miles, distance)
      const fraction = miles / distance
      const latitude = start.lat + (end.lat - start.lat) * fraction + Math.sin(fraction * Math.PI) * latBend
      const longitude = start.lon + (end.lon - start.lon) * fraction + Math.sin(fraction * Math.PI) * lonBend
      const forecast = Array.from({ length: 49 }, (_, hour) => {
        const storm = routeIndex === 1 && hour >= 9 && hour <= 17 && fraction > 0.35 && fraction < 0.7
        const wind = 16 + routeIndex * 4 + (storm ? 20 : 0) + Math.sin(hour / 5 + fraction) * 5
        const rain = storm ? 0.18 : Math.max(0, Math.sin(hour / 4 + fraction * 7) * 0.035)
        const snow = 0
        const risk = riskFor(wind, rain, snow, trip.load_weight_lb)
        return { hour, wind_mph: Number(wind.toFixed(1)), rain_in_hr: Number(rain.toFixed(2)), snow_in_hr: snow, risk, risk_label: label(risk) }
      })
      const actualIndex = Math.min(48, Math.max(0, Math.round(duration * fraction / 3600)))
      const reading = forecast[actualIndex]
      checkpoints.push({ distance_from_origin_miles: Number(miles.toFixed(1)), latitude, longitude,
        estimated_arrival_time: new Date(departure.getTime() + duration * fraction * 1000).toISOString(),
        ...reading, weather_status: 'available', weather_note: null, forecast })
    }
    const riskMiles: Record<RiskLabel, number> = { low: 0, moderate: 0, high: 0, severe: 0, no_travel: 0, unknown: 0 }
    let prior = 0
    let score = 0
    checkpoints.forEach((point) => {
      const segment = point.distance_from_origin_miles - prior
      prior = point.distance_from_origin_miles
      riskMiles[point.risk_label] += segment
      score += point.risk * segment
    })
    const geometry = offsets.map((offset) => {
      const fraction = offset / offsets[offsets.length - 1]
      return { latitude: start.lat + (end.lat - start.lat) * fraction + Math.sin(fraction * Math.PI) * latBend,
        longitude: start.lon + (end.lon - start.lon) * fraction + Math.sin(fraction * Math.PI) * lonBend }
    })
    return { id: `route-${routeIndex + 1}`, name: `Route ${routeIndex + 1}`, distance_miles: distance,
      duration_seconds: duration, duration_minutes: Math.round(duration / 60),
      arrival_time: new Date(departure.getTime() + duration * 1000).toISOString(), checkpoint_count: checkpoints.length,
      risk_miles: Object.fromEntries(Object.entries(riskMiles).map(([key, value]) => [key, Number(value.toFixed(1))])) as Record<RiskLabel, number>,
      average_risk: Number((score / distance).toFixed(3)), unknown_checkpoints: 0, checkpoints, geometry,
      recommended: false, safety_status: 'assessed' }
  })
  const safe = routes.filter((route) => route.risk_miles.no_travel === 0)
  const pool = safe.length ? safe : routes
  const recommended = [...pool].sort((a, b) => a.risk_miles.severe - b.risk_miles.severe || a.risk_miles.high - b.risk_miles.high || (a.average_risk || 0) - (b.average_risk || 0) || a.duration_seconds - b.duration_seconds)[0]
  recommended.recommended = true
  return { origin: { ...start, label: 'Chicago, IL (demo)' }, destination: { ...end, label: 'Denver, CO (demo)' }, routes,
    recommended_route_id: recommended.id,
    recommendation_note: 'Demo scenario only. Ranking uses severe-risk miles, high-risk miles, average risk, and drive time.',
    weather_horizon_note: 'All routes and weather readings in demo mode are simulated. Do not use for dispatch decisions.' }
}

function label(risk: number): RiskLabel { return (['low', 'moderate', 'high', 'severe', 'no_travel', 'unknown'] as RiskLabel[])[risk] }
function riskFor(wind: number, rain: number, snow: number, load: number) {
  const windRisk = wind >= 55 || (wind >= 45 && load > 30000) ? 4 : wind >= 45 ? 3 : wind >= 35 ? (load > 40000 ? 3 : 2) : wind >= 25 ? 1 : 0
  const rainRisk = rain > 1 ? 4 : rain >= 0.5 ? 3 : rain >= 0.25 ? 2 : rain >= 0.1 ? 1 : 0
  const snowRisk = snow > 3 ? 4 : snow >= 2 ? 3 : snow >= 1 ? 2 : snow >= 0.5 ? 1 : 0
  return Math.max(windRisk, rainRisk, snowRisk)
}

