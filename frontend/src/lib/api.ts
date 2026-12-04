export type Provenance = 'verified' | 'simulated' | 'literature' | 'model'

export interface Envelope<T> {
  data: T
  provenance: Provenance
  source: string
  generatedAt: string
}

export async function api<T>(path: string, init?: RequestInit): Promise<Envelope<T>> {
  const res = await fetch(`/api${path}`, init)
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`)
  return res.json()
}

export interface WeatherDay {
  date: string
  et0_mm: number | null
  et0_raw_mm: number | null
  tmean_c: number | null
  tmax_c: number | null
  tmin_c: number | null
  rh_pct: number | null
  wind2m_ms: number | null
  solar_mj: number | null
  command_rain_mm: number | null
  catchment_rain_mm: number | null
  rain_source: 'IMD' | 'IMERG' | 'IMERG (IMD-scaled)' | 'Open-Meteo archive' | null
  et0_source: 'NASA POWER' | 'Open-Meteo' | null
}

export interface ClimMonth {
  month: number
  et0_mm: number
  command_rain_mm: number
  catchment_rain_mm: number
  tmean_c: number
}

export type Stress = 'low' | 'moderate' | 'high'

export interface ZoneDecision {
  zone_id: string
  canal: 'lbc' | 'rbc'
  area_ha: number
  kc: number
  kc_source: 'ndvi' | 'calendar'
  etc_mm: number
  nir_mm: number
  soil_mm: number
  demand_mcm: number
  allocated_mcm: number
  met: number
  stress: Stress
  crops: Record<string, number>
}

export interface Decision {
  date: string
  horizon_days: number
  status: string
  recommendation: {
    release_cumecs: number
    by_canal_cumecs: { lbc: number; rbc: number }
    demand_mcm: number
    allocated_mcm: number
    demand_met: number
    binding: string[]
    max_fraction_short: number
  }
  reservoir: {
    storage_mcm: number
    storage_pct: number
    level_m: number
    inflow_cumecs: number
    storage_change_7d_pct: number
    floor_mcm: number
    live_mcm: number
    dead_storage_mcm: number
    live_capacity_mcm: number
    reserve_target_mcm: number
    provenance: string
    observed_on?: string | null
    observed_source?: string | null
  }
  operations: { enabled: boolean; in_season: boolean; min_flow_cumecs: { lbc: number; rbc: number }; ramp_cumecs_per_day: { lbc: number; rbc: number }; prev_release_cumecs: { lbc: number; rbc: number }; status: string }
  forecast: { date: string; et0_mm: number; rain_mm: number; source: string }[]
  forecast_source: string
  is_today: boolean
  plan: { day: number; release_cumecs: { lbc: number; rbc: number }; storage_end_mcm: number; zones: Record<string, { demand_mcm: number; allocated_mcm: number }> }[]
  zones: ZoneDecision[]
  assumptions: Record<string, unknown>
}

export interface DecisionParams {
  date: string
  hedge?: number
  storage_pct?: number
  canal_scale?: number
  demand_scale?: number
  inflow_scale?: number
  kc_mode?: 'ndvi' | 'calendar'
}

export const decisionQuery = (p: DecisionParams) => {
  const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]))
  return { queryKey: ['decision', p], queryFn: () => api<Decision>(`/decision?${q}`) }
}

export interface EvalRow { date: string; policy: 'irriguard' | 'fixed'; release_cumecs: number; released_mcm: number; demand_mcm: number; supplied_mcm: number; excess_mcm: number; storage_mcm: number; min_zone_met: number; zones_below_70?: number }
export interface EvalSummary { released_mcm: number; demand_mcm: number; supplied_mcm: number; unmet_mcm: number; excess_mcm: number; demand_met_pct: number; water_productivity_pct: number; end_storage_mcm: number; end_live_mcm: number; min_storage_mcm: number; days_any_zone_below_70pct: number; hit_dead_storage?: boolean; first_day_at_dead_storage?: string | null; days_at_dead_storage?: number }
export type ExpSummary = Pick<EvalSummary, 'released_mcm' | 'demand_mcm' | 'demand_met_pct' | 'water_productivity_pct' | 'end_live_mcm' | 'excess_mcm' | 'days_any_zone_below_70pct' | 'hit_dead_storage' | 'first_day_at_dead_storage' | 'days_at_dead_storage'>
export interface Experiments {
  seasons: Record<string, { start: string; end: string; label: string; why: string; other_release_mcm_per_day: number; summary: { irriguard: ExpSummary; fixed: ExpSummary } }>
  ablation: Record<string, { mode: string; name: string; irriguard: ExpSummary }[]>
  efficiency: Record<string, { efficiency: number; irriguard: ExpSummary; fixed: ExpSummary; saving_pct: number }[]>
}
export interface Evaluation { start: string; end: string; start_storage_mcm: number; summary: { irriguard: EvalSummary; fixed: EvalSummary }; daily: EvalRow[] }

export interface LiveStatus {
  today?: string
  built_utc?: string
  age_hours?: number
  first?: string
  last?: string
  ok?: boolean
  error?: string
  calibration?: {
    et0: { daily_r: number; mae_mm_after_ratio: number }
    rain_command: { annual_imd_mm: number; annual_om_point_mm: number; daily_r: number; monthly_r: number }
    forecast_skill_2023_2025: { rain_daily_r_vs_imd: number; rain_mae_mm_forecast: number; rain_mae_mm_climatology: number; et0_mae_mm_forecast_calibrated: number; et0_mae_mm_climatology: number }
  } | null
}
