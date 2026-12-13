import { useEffect } from 'react'
import { CircleMarker, MapContainer, Popup, Polyline, TileLayer, useMap } from 'react-leaflet'
import type { Checkpoint, RouteSummary, WeatherReading } from '../types'
import { riskColor } from './RiskLegend'

const routeColors: Record<string, string> = { 'route-1': '#147d76', 'route-2': '#e89528', 'route-3': '#64748b' }
const tileUrl = import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const riskName = (value: string) => value.replace('_', ' ')

function FitRoutes({ routes }: { routes: RouteSummary[] }) {
  const map = useMap()
  useEffect(() => {
    const coordinates = routes.flatMap((route) => route.geometry.map((point) => [point.latitude, point.longitude] as [number, number]))
    if (coordinates.length) map.fitBounds(coordinates, { padding: [30, 30], maxZoom: 8 })
  }, [routes, map])
  return null
}

interface Props { routes: RouteSummary[]; selectedId: string; forecastHour: number; departureTime: string }

function activeReading(checkpoint: Checkpoint, hour: number): WeatherReading {
  return checkpoint.forecast?.find((reading) => reading.hour === hour) || { wind_mph: null, rain_in_hr: null, snow_in_hr: null, risk: 5, risk_label: 'unknown' }
}

export function RouteMap({ routes, selectedId, forecastHour, departureTime }: Props) {
  const center = routes[0]?.geometry[0]
  if (!center) return <div className="map-placeholder">Map is unavailable because route geometry was not returned.</div>
  return <MapContainer center={[center.latitude, center.longitude]} zoom={5} scrollWheelZoom className="route-map">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url={tileUrl} />
    <FitRoutes routes={routes} />
    {routes.map((route) => <Polyline key={route.id} positions={route.geometry.map((point) => [point.latitude, point.longitude])} pathOptions={{ color: routeColors[route.id], weight: route.id === selectedId ? 6 : 3, opacity: route.id === selectedId ? 0.95 : 0.56 }} />)}
    {routes.flatMap((route) => route.checkpoints.map((checkpoint, index) => {
      const reading = activeReading(checkpoint, forecastHour)
      return <CircleMarker key={`${route.id}-${index}`} center={[checkpoint.latitude, checkpoint.longitude]} radius={route.id === selectedId ? 7 : 5} pathOptions={{ color: '#fff', weight: 2, fillColor: riskColor(reading.risk_label), fillOpacity: route.id === selectedId ? 0.98 : 0.68 }}>
        <Popup><div className="checkpoint-popup"><strong>{route.name} · {checkpoint.distance_from_origin_miles} mi</strong><span>Forecast: {new Date(new Date(departureTime).getTime() + forecastHour * 3600000).toLocaleString()}</span><span>Risk: <b>{riskName(reading.risk_label)}</b></span><span>Wind {reading.wind_mph == null ? '—' : `${reading.wind_mph.toFixed(1)} mph`} · Rain {reading.rain_in_hr == null ? '—' : `${reading.rain_in_hr.toFixed(2)} in/hr`}</span><span>Snow {reading.snow_in_hr == null ? '—' : `${reading.snow_in_hr.toFixed(2)} in/hr`}</span><small>Trip ETA here: {new Date(checkpoint.estimated_arrival_time).toLocaleString()}</small>{checkpoint.weather_note && <small>{checkpoint.weather_note}</small>}</div></Popup>
      </CircleMarker>
    }))}
  </MapContainer>
}

