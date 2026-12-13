import { ArrowRight, Clock3, Map, ShieldAlert, ShieldCheck, Wind } from 'lucide-react'
import { format } from 'date-fns'
import type { RouteSummary } from '../types'
import { riskClass } from './RiskLegend'

const colors: Record<string, string> = { 'route-1': '#147d76', 'route-2': '#e89528', 'route-3': '#64748b' }

interface Props { route: RouteSummary; selected: boolean; onSelect: () => void }

export function RouteCard({ route, selected, onSelect }: Props) {
  const eta = new Date(route.arrival_time)
  const hours = Math.floor(route.duration_minutes / 60)
  const minutes = route.duration_minutes % 60
  return <button onClick={onSelect} className={`route-card w-full text-left ${selected ? 'route-card-selected' : ''} ${route.recommended ? 'route-card-recommended' : ''}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-center gap-2.5"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: colors[route.id] }} /><span className="font-semibold">{route.name}</span></div>
      {route.recommended ? <span className="recommend-tag"><ShieldCheck size={13} /> Safest pick</span> : route.safety_status === 'unsafe' ? <span className="unsafe-tag"><ShieldAlert size={13} /> Unsafe</span> : null}
    </div>
    <div className="mt-4 grid grid-cols-3 gap-2">
      <div><p className="stat-label">Distance</p><p className="stat-value">{route.distance_miles.toLocaleString()} <small>mi</small></p></div>
      <div><p className="stat-label">Drive time</p><p className="stat-value">{hours}h {minutes}m</p></div>
      <div><p className="stat-label">ETA</p><p className="stat-value">{format(eta, 'h:mm a')}<small> · {format(eta, 'MMM d')}</small></p></div>
    </div>
    <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-line pt-3 text-xs text-muted">
      <span className="flex items-center gap-1"><Wind size={13} /> Severe {route.risk_miles.severe.toFixed(1)} mi</span>
      <span>High {route.risk_miles.high.toFixed(1)} mi</span>
      <span><Map size={13} className="mr-1 inline" />{route.checkpoint_count} checkpoints</span>
      <span><Clock3 size={13} className="mr-1 inline" />Avg risk {route.average_risk == null ? '—' : route.average_risk.toFixed(2)} / 4</span>
    </div>
    {route.risk_miles.no_travel > 0 && <p className={`mt-3 rounded-lg px-3 py-2 text-xs font-medium ${riskClass('no_travel')}`}>No-travel conditions over {route.risk_miles.no_travel.toFixed(1)} miles. Do not depart through this segment.</p>}
    {route.unknown_checkpoints > 0 && <p className={`mt-2 rounded-lg px-3 py-2 text-xs ${riskClass('unknown')}`}>{route.unknown_checkpoints} checkpoint forecast{route.unknown_checkpoints === 1 ? '' : 's'} unavailable; assessment incomplete.</p>}
    {selected && <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-accent">View route details <ArrowRight size={13} /></div>}
  </button>
}

