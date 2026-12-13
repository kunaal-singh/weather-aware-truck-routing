import { CloudRain, CloudSnow, Wind } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { RouteSummary } from '../types'
import { riskColor } from './RiskLegend'

interface Props { route: RouteSummary; hour: number; onHourChange: (hour: number) => void; departureTime: string }

export function WeatherHeatmap({ route, hour, onHourChange, departureTime }: Props) {
  const miles: Record<string, number> = { low: 0, moderate: 0, high: 0, severe: 0, no_travel: 0, unknown: 0 }
  let covered = 0
  let previous = 0
  route.checkpoints.forEach((point) => {
    const reading = point.forecast?.find((entry) => entry.hour === hour)
    const distance = Math.max(0, point.distance_from_origin_miles - previous)
    previous = point.distance_from_origin_miles
    const risk = reading?.risk_label || 'unknown'
    miles[risk] = (miles[risk] || 0) + distance
    if (risk !== 'unknown') covered += 1
  })
  const data = Object.entries(miles).map(([risk, value]) => ({ risk: risk.replace('_', ' '), miles: Number(value.toFixed(1)), fill: riskColor(risk) }))
  const selectedTime = new Date(new Date(departureTime).getTime() + hour * 3600000)
  const readings = route.checkpoints.map((point) => point.forecast?.find((entry) => entry.hour === hour)).filter(Boolean)
  const average = (key: 'wind_mph' | 'rain_in_hr' | 'snow_in_hr') => {
    const values = readings.map((reading) => reading?.[key]).filter((value): value is number => value != null)
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
  }
  return <section>
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div><h3 className="section-title">Weather heatmap</h3><p className="section-subtitle">Route checkpoint intensity at the selected forecast hour</p></div>
      <span className="rounded-lg bg-canvas px-3 py-1.5 text-xs font-semibold text-ink">{selectedTime.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric' })}</span>
    </div>
    <div className="mb-4 grid grid-cols-3 gap-2">
      <div className="weather-stat"><Wind size={14} /><span>{average('wind_mph') == null ? '—' : `${average('wind_mph')!.toFixed(0)} mph`}</span><small>Avg wind</small></div>
      <div className="weather-stat"><CloudRain size={14} /><span>{average('rain_in_hr') == null ? '—' : `${average('rain_in_hr')!.toFixed(2)} in/hr`}</span><small>Avg rain</small></div>
      <div className="weather-stat"><CloudSnow size={14} /><span>{average('snow_in_hr') == null ? '—' : `${average('snow_in_hr')!.toFixed(2)} in/hr`}</span><small>Avg snow</small></div>
    </div>
    <div className="h-36 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 4 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" tick={{ fontSize: 10 }} unit=" mi" axisLine={false} tickLine={false} /><YAxis type="category" dataKey="risk" width={70} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip formatter={(value) => [`${value} miles`, 'Exposure']} /><Bar dataKey="miles" radius={[0, 5, 5, 0]}>{data.map((entry) => <Cell key={entry.risk} fill={entry.fill} />)}</Bar></BarChart></ResponsiveContainer></div>
    <div className="mt-4 flex items-center gap-3"><span className="text-xs font-semibold text-muted">0h</span><input aria-label="Forecast hour" type="range" min="0" max="48" value={hour} onChange={(event) => onHourChange(Number(event.target.value))} className="forecast-range" /><span className="text-xs font-semibold text-muted">48h</span><span className="min-w-12 text-right text-sm font-bold">+{hour}h</span></div>
    <p className="mt-2 text-xs text-muted">Forecast coverage: {covered} of {route.checkpoints.length} checkpoints. Unavailable values remain unknown.</p>
  </section>
}

