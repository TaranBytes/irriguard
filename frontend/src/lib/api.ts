export type Provenance = 'verified' | 'simulated' | 'literature' | 'model'

export interface Envelope<T> {
  data: T
  provenance: Provenance
  source: string
  generatedAt: string
}

export async function api<T>(path: string): Promise<Envelope<T>> {
  const res = await fetch(`/api${path}`)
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
}

export interface ClimMonth {
  month: number
  et0_mm: number
  command_rain_mm: number
  catchment_rain_mm: number
  tmean_c: number
}
