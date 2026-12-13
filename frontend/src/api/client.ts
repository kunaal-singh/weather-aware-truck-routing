import type { PlanResult } from '../types'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'

export interface TripRequest {
  origin: string
  destination: string
  departure_time: string
  load_weight_lb: number
  checkpoint_interval_miles: number
}

export async function generateRoutes(trip: TripRequest): Promise<PlanResult> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}/routes/generate/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(trip),
    })
  } catch {
    throw new Error('The routing service could not be reached. Check that the backend is running.')
  }
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = body?.error?.message || body?.detail || 'Route planning failed. Please try again.'
    throw new Error(message)
  }
  return body as PlanResult
}

