import { lazy, Suspense, useMemo, useState } from 'react'
import { Activity, CloudSun, Compass, ShieldCheck, Truck } from 'lucide-react'
import { generateRoutes, type TripRequest } from '../api/client'
import { createDemoPlan } from '../api/demo'
import type { PlanResult } from '../types'
import { RouteSearchForm } from './RouteSearchForm'
import { RouteCard } from './RouteCard'
import { RiskLegend } from './RiskLegend'

const RouteMap = lazy(() => import('./RouteMap').then((module) => ({ default: module.RouteMap })))
const WeatherHeatmap = lazy(() => import('./WeatherHeatmap').then((module) => ({ default: module.WeatherHeatmap })))

const demoMode = import.meta.env.VITE_DEMO_MODE === 'true'

export default function Dashboard() {
  const [result, setResult] = useState<PlanResult | null>(null)
  const [trip, setTrip] = useState<TripRequest | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [forecastHour, setForecastHour] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showError, setShowError] = useState(false)

  async function submit(request: TripRequest) {
    setLoading(true)
    setError('')
    setShowError(false)
    setResult(null)
    try {
      const next = demoMode ? createDemoPlan(request) : await generateRoutes(request)
      setTrip(request)
      setResult(next)
      setSelectedId(next.recommended_route_id || next.routes[0]?.id || '')
      setForecastHour(0)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Route planning failed.')
      setShowError(true)
    } finally {
      setLoading(false)
    }
  }

  const selected = useMemo(() => result?.routes.find((route) => route.id === selectedId), [result, selectedId])
  const recommendedUnsafe = result?.routes.find((route) => route.id === result.recommended_route_id)?.safety_status === 'unsafe'

  return <div className="min-h-screen bg-canvas text-ink">
    <header className="sticky top-0 z-[1000] border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-3.5 lg:px-8">
        <div className="flex items-center"><img src="/northstar-logo.png" alt="Northstar Weather-Aware Routing" className="h-[60px] w-[106px] rounded-lg border border-line object-contain" /></div>
        <nav className="hidden items-center gap-7 text-sm font-medium text-muted md:flex"><a className="nav-active" href="#planner">Route planner</a><a href="#comparison">Route comparison</a><a href="#map">Weather map</a></nav>
        <div className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${demoMode ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-emerald-100 bg-emerald-50 text-emerald-700'}`}><span className={`h-2 w-2 rounded-full ${demoMode ? 'bg-amber-500' : 'bg-emerald-500'}`} /> {demoMode ? 'Demo mode' : 'Live services'}</div>
      </div>
    </header>
    {demoMode && <div className="bg-amber-100 px-5 py-2 text-center text-xs font-bold tracking-wide text-amber-900">DEMO MODE · Routes and weather are simulated. Do not use for dispatch decisions.</div>}
    <main className="mx-auto max-w-[1500px] px-5 py-7 lg:px-8 lg:py-9">
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="eyebrow"><CloudSun size={14} /> FLEET WEATHER INTELLIGENCE</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[34px]">Good morning, dispatcher</h1><p className="mt-1 text-sm text-muted">Build a safer plan with forecasts timed to your truck’s arrival.</p></div><div className="flex gap-2"><span className="header-chip"><Truck size={15} /> Truck routes</span><span className="header-chip"><Activity size={15} /> 48-hour forecast</span></div></div>
      <section id="planner" className="panel mb-7 scroll-mt-24">
        <div className="mb-5 flex items-center gap-3"><div className="icon-tile"><Compass size={17} /></div><div><h2 className="section-title">Plan your trip</h2><p className="section-subtitle">Set your load and departure to compare available truck routes.</p></div></div>
        <RouteSearchForm onSubmit={submit} loading={loading} />
      </section>
      {showError && <div role="alert" className="mb-7 flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><div><p className="font-semibold">We couldn’t build this route comparison</p><p className="mt-1">{error}</p>{error.includes('ORS_API_KEY') && <p className="mt-2 text-xs">Add your OpenRouteService key to <code>backend/.env</code>, then restart the API server.</p>}</div><button className="font-semibold" onClick={() => setShowError(false)} aria-label="Dismiss error">×</button></div>}
      {loading && <div className="panel mb-7 flex items-center gap-3 py-8"><span className="spinner spinner-dark" /><div><p className="text-sm font-semibold">Checking three truck route alternatives</p><p className="mt-1 text-xs text-muted">Geocoding locations and sampling arrival-time weather at each checkpoint.</p></div></div>}
      {!result && !loading && <div className="panel empty-state"><div className="empty-icon"><ShieldCheck size={25} /></div><h2 className="mt-4 text-lg font-semibold">Your route comparison starts here</h2><p className="mt-2 max-w-md text-sm leading-6 text-muted">Enter your origin, destination, departure, and load weight. Northstar will compare three provider routes against hourly weather conditions.</p></div>}
      {result && <>
        <section id="comparison" className="mb-7 scroll-mt-24">
          <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end"><div><div className="flex items-center gap-2"><h2 className="section-title text-lg">Route comparison</h2><span className="count-chip">{result.routes.length} alternatives</span></div><p className="section-subtitle mt-1">{result.origin.label} <span className="mx-1">→</span> {result.destination.label} · {trip?.load_weight_lb.toLocaleString()} lb load · {trip?.checkpoint_interval_miles} mi sampling</p></div><div className="rounded-lg bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800"><ShieldCheck className="mr-1 inline" size={14} />{recommendedUnsafe ? 'All routes include no-travel conditions' : 'Recommendation prioritizes safety, then time'}</div></div>
          <div className="grid gap-3 xl:grid-cols-3">{result.routes.map((route) => <RouteCard key={route.id} route={route} selected={selectedId === route.id} onSelect={() => setSelectedId(route.id)} />)}</div>
        </section>
        {selected && trip && <section className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
          <div id="map" className="panel scroll-mt-24 p-0"><div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="section-title">Weather corridor</h2><p className="section-subtitle">Select a checkpoint to inspect local conditions and arrival time.</p></div><span className="rounded-lg bg-canvas px-3 py-1.5 text-xs font-semibold text-muted">{selected.name} · {selected.distance_miles} mi</span></div><div className="map-frame"><Suspense fallback={<div className="map-placeholder">Loading interactive map…</div>}><RouteMap routes={result.routes} selectedId={selectedId} forecastHour={forecastHour} departureTime={trip.departure_time} /></Suspense></div><div className="border-t border-line px-5 py-3.5"><RiskLegend /></div></div>
          <div className="panel flex flex-col gap-5"><Suspense fallback={<p className="text-xs text-muted">Loading forecast chart…</p>}><WeatherHeatmap route={selected} hour={forecastHour} onHourChange={setForecastHour} departureTime={trip.departure_time} /></Suspense><div className="border-t border-line pt-4"><h3 className="section-title">Selected route assessment</h3><p className="section-subtitle">{selected.safety_status === 'unsafe' ? 'This route contains a no-travel segment.' : selected.safety_status === 'assessment_incomplete' ? 'Some weather data is unavailable; use caution.' : 'Weather data is available for each sampled checkpoint.'}</p><div className="mt-3 grid grid-cols-2 gap-2"><div className="summary-tile"><small>Low risk</small><b>{selected.risk_miles.low.toFixed(1)} mi</b></div><div className="summary-tile"><small>Moderate risk</small><b>{selected.risk_miles.moderate.toFixed(1)} mi</b></div><div className="summary-tile"><small>Severe risk</small><b>{selected.risk_miles.severe.toFixed(1)} mi</b></div><div className="summary-tile"><small>No travel</small><b>{selected.risk_miles.no_travel.toFixed(1)} mi</b></div></div></div><div className="rounded-xl bg-canvas px-4 py-3 text-xs leading-5 text-muted">{result.recommendation_note} {result.weather_horizon_note}</div></div>
        </section>}
      </>}
      <footer className="mt-8 flex flex-col justify-between gap-2 border-t border-line py-5 text-xs text-muted sm:flex-row"><span>Northstar · Weather-aware truck routing</span><span>Weather uncertainty is surfaced at each checkpoint.</span></footer>
    </main>
  </div>
}

