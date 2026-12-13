export type RiskLabel = 'low' | 'moderate' | 'high' | 'severe' | 'no_travel' | 'unknown'

export interface WeatherReading {
  wind_mph: number | null
  rain_in_hr: number | null
  snow_in_hr: number | null
  risk: number
  risk_label: RiskLabel
  hour?: number
}

export interface Checkpoint extends WeatherReading {
  distance_from_origin_miles: number
  latitude: number
  longitude: number
  estimated_arrival_time: string
  weather_status: 'available' | 'unavailable'
  weather_note: string | null
  forecast: WeatherReading[]
}

export interface RouteSummary {
  id: string
  name: string
  distance_miles: number
  duration_seconds: number
  duration_minutes: number
  arrival_time: string
  checkpoint_count: number
  risk_miles: Record<RiskLabel, number>
  average_risk: number | null
  unknown_checkpoints: number
  checkpoints: Checkpoint[]
  geometry: { latitude: number; longitude: number }[]
  recommended: boolean
  safety_status: 'unsafe' | 'assessment_incomplete' | 'assessed'
}

export interface PlanResult {
  origin: { label: string; lat: number; lon: number }
  destination: { label: string; lat: number; lon: number }
  routes: RouteSummary[]
  recommended_route_id: string | null
  recommendation_note: string
  weather_horizon_note: string
}

