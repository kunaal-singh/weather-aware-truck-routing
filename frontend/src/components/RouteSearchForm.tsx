import { useState, type FormEvent } from 'react'
import { ArrowUp, CalendarDays, MapPin, Weight } from 'lucide-react'
import type { TripRequest } from '../api/client'

function localDateTimeValue() {
  const now = new Date(Date.now() + 60 * 60 * 1000)
  now.setMinutes(Math.ceil(now.getMinutes() / 15) * 15, 0, 0)
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

interface Props { onSubmit: (trip: TripRequest) => void; loading: boolean }

export function RouteSearchForm({ onSubmit, loading }: Props) {
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [departure, setDeparture] = useState(localDateTimeValue)
  const [weight, setWeight] = useState('32000')
  const [interval, setInterval] = useState('25')
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const pounds = Number(weight)
    if (!origin.trim() || !destination.trim()) return setError('Enter both an origin and destination.')
    if (origin.trim().toLowerCase() === destination.trim().toLowerCase()) return setError('Origin and destination must be different.')
    if (!departure || new Date(departure).getTime() < Date.now()) return setError('Choose a departure time in the future.')
    if (!Number.isFinite(pounds) || pounds < 0 || pounds > 200000) return setError('Load weight must be between 0 and 200,000 lb.')
    setError('')
    onSubmit({ origin: origin.trim(), destination: destination.trim(), departure_time: new Date(departure).toISOString(), load_weight_lb: pounds, checkpoint_interval_miles: Number(interval) })
  }

  return <form onSubmit={submit} className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="field-label">Origin<div className="field-wrap"><MapPin size={16} /><input required maxLength={200} value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="City, state or address" /></div></label>
      <label className="field-label">Destination<div className="field-wrap"><MapPin size={16} /><input required maxLength={200} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Where are you headed?" /></div></label>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="field-label">Departure date & time<div className="field-wrap"><CalendarDays size={16} /><input required type="datetime-local" value={departure} onChange={(e) => setDeparture(e.target.value)} /></div></label>
      <label className="field-label">Truck load weight<div className="field-wrap"><Weight size={16} /><input required type="number" min="0" max="200000" step="1" value={weight} onChange={(e) => setWeight(e.target.value)} /><span className="field-unit">lb</span></div></label>
      <label className="field-label">Checkpoint interval<select className="field-select" value={interval} onChange={(e) => setInterval(e.target.value)}><option value="10">Every 10 miles</option><option value="25">Every 25 miles</option><option value="50">Every 50 miles</option></select></label>
    </div>
    {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
    <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted">Weather is checked at the estimated arrival time for each checkpoint.</p>
      <button type="submit" disabled={loading} className="primary-button">{loading ? <><span className="spinner" /> Finding safe routes…</> : <>Compare routes <ArrowUp size={15} /></>}</button>
    </div>
  </form>
}

