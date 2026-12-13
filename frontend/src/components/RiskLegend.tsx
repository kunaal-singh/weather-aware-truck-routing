import type { RiskLabel } from '../types'

const items: { label: RiskLabel; name: string; color: string }[] = [
  { label: 'low', name: 'Low', color: 'bg-emerald-500' },
  { label: 'moderate', name: 'Moderate', color: 'bg-amber-400' },
  { label: 'high', name: 'High', color: 'bg-orange-500' },
  { label: 'severe', name: 'Severe', color: 'bg-rose-600' },
  { label: 'no_travel', name: 'No travel', color: 'bg-violet-700' },
  { label: 'unknown', name: 'Unknown', color: 'bg-slate-400' },
]

export function RiskLegend() {
  return <div className="flex flex-wrap gap-x-4 gap-y-2">{items.map((item) => <span key={item.label} className="flex items-center gap-2 text-xs text-muted"><i className={`h-2.5 w-2.5 rounded-full ${item.color}`} />{item.name}</span>)}</div>
}

export function riskClass(risk: string) {
  return ({ low: 'risk-low', moderate: 'risk-moderate', high: 'risk-high', severe: 'risk-severe', no_travel: 'risk-no-travel', unknown: 'risk-unknown' } as Record<string, string>)[risk] || 'risk-unknown'
}

export function riskColor(risk: string) {
  return ({ low: '#10b981', moderate: '#f5b82e', high: '#f97316', severe: '#e23d54', no_travel: '#7139a5', unknown: '#94a3b8' } as Record<string, string>)[risk] || '#94a3b8'
}

