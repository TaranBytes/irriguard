import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, type Provenance } from '@/lib/api'
import { Page, PageHeader, ChartCard, tooltipStyle, axisTick } from '@/components/Page'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { RollingNumber } from '@/components/RollingNumber'
import { EASE } from '@/lib/device'

type DS = { name: string; source: string; use: string; from: number; to: number; p: Provenance; detail: string }
const Y0 = 2000, Y1 = 2027
const DATASETS: DS[] = [
  { name: 'Ukai level & live storage', source: 'India-WRIS (Gujarat agency)', use: 'Starting storage for every decision; calibration target', from: 2009, to: 2023.95, p: 'verified', detail: '3,707 days · FRL 105.16 m · 7,414 MCM' },
  { name: 'Gauge rainfall', source: 'IMD gridded 0.25°', use: 'Rain on fields and catchment', from: 2000, to: 2026, p: 'verified', detail: '2000–2025, no gaps · primary rain' },
  { name: 'Satellite rainfall', source: 'GPM IMERG (NASA POWER)', use: 'Rain after 2025; cross-check of IMD', from: 2000.42, to: 2026.7, p: 'verified', detail: 'monthly r 0.98 with IMD' },
  { name: 'Weather for reference ET', source: 'NASA POWER (MERRA-2, CERES)', use: 'FAO-56 Penman–Monteith ET', from: 2000, to: 2026.5, p: 'verified', detail: '4 points · dew point bias-corrected vs Surat' },
  { name: 'Ground station check', source: 'NOAA GSOD, Surat', use: 'Bias check of reanalysis', from: 2000, to: 2026, p: 'verified', detail: '9,238 days' },
  { name: 'Crop greenness (NDVI)', source: 'MODIS MOD13Q1.061 via AppEEARS', use: 'Crop factor per zone', from: 2014.95, to: 2026.85, p: 'verified', detail: '6 zones × 274 composites · cloud-checked' },
  { name: 'Crop calendar & Kc tables', source: 'FAO-56 (Allen et al. 1998)', use: 'Fallback crop factor in cloudy weeks', from: Y0, to: Y1, p: 'literature', detail: 'sugarcane, wheat, paddy, summer veg.' },
  { name: 'MDDL 82.30 m', source: 'SANDRP Ukai report (2006)', use: 'Storage floor', from: Y0, to: Y1, p: 'literature', detail: '' },
  { name: 'Annual allocation, command areas', source: 'SCET Ukai visit report', use: 'Canal capacities (estimated), fixed-schedule baseline', from: Y0, to: Y1, p: 'literature', detail: '3,960 MCM · RBC 2,275 km² · LBC 1,522 km²' },
  { name: 'Inflow', source: 'Rain-runoff model', use: 'Water entering Ukai', from: 2000, to: 2026.5, p: 'model', detail: 'calibrated on observed storage, r 0.93' },
  { name: 'Canal releases (baseline)', source: 'Synthetic fixed schedule', use: 'Comparison only', from: Y0, to: Y1, p: 'simulated', detail: 'no department records published' },
  { name: 'Zones and canal lines', source: 'Prototype geometry', use: 'Map and demand areas', from: Y0, to: Y1, p: 'simulated', detail: 'not official boundaries' },
]

export function Data() {
  const { data: bt } = useQuery({ queryKey: ['backtest'], queryFn: () => api<{ mae_by_lead_mm: Record<string, number[]>; mae_10day_mm: Record<string, number>; skill_vs_climatology_pct: number; origins: number }>('/forecast/backtest') })
  const lead = bt ? bt.data.mae_by_lead_mm.arima.map((v, i) => ({ lead: i + 1, arima: v, blend: bt.data.mae_by_lead_mm.blend[i], climatology: bt.data.mae_by_lead_mm.climatology[i] })) : []
  const years = Array.from({ length: (Y1 - Y0) / 5 + 1 }, (_, i) => Y0 + i * 5)

  return (
    <Page>
      <PageHeader eyebrow="Data & methods" title="Every number," accent="and where it came from." lede="Real measurements where they exist, published values where they don't, and models only where nothing else is possible. Each one is labelled on every screen." />

      <ChartCard className="mt-10" title="Coverage, 2000 → 2026">
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div className="relative ml-[300px] h-5 text-[11px] text-dim">{years.map((y) => <span key={y} className="absolute -translate-x-1/2" style={{ left: `${((y - Y0) / (Y1 - Y0)) * 100}%` }}>{y}</span>)}</div>
            <div className="space-y-2">
              {DATASETS.map((d, i) => {
                const left = ((d.from - Y0) / (Y1 - Y0)) * 100, width = ((d.to - d.from) / (Y1 - Y0)) * 100
                const color = { verified: 'var(--crop)', literature: 'var(--sun)', model: 'var(--water)', simulated: 'var(--sim)' }[d.p]
                return (
                  <motion.div key={d.name} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04, duration: 0.5, ease: EASE }} className="group grid grid-cols-[300px_1fr] items-center gap-0">
                    <div className="pr-4">
                      <div className="flex items-center gap-2 text-sm font-medium">{d.name}<ProvenanceBadge p={d.p} /></div>
                      <div className="truncate text-xs text-dim">{d.source}</div>
                    </div>
                    <div className="relative h-7 rounded-lg bg-raised">
                      <motion.div className="absolute inset-y-1 rounded-md" style={{ left: `${left}%`, background: color, opacity: d.p === 'verified' ? 0.85 : 0.4 }} initial={{ width: 0 }} whileInView={{ width: `${width}%` }} viewport={{ once: true }} transition={{ delay: 0.2 + i * 0.04, duration: 0.9, ease: EASE }} />
                      <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-[11px] text-fg opacity-0 transition-opacity group-hover:opacity-100">{d.use}{d.detail ? ` · ${d.detail}` : ''}</span>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </div>
      </ChartCard>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <ChartCard title="Forecast skill on years it never saw" p="model" note={`ARIMA(2,0,1) on reference-ET anomalies, trained 2001–2019, tested on ${bt?.data.origins ?? '…'} forecasts in 2021–2025. Lower is better.`}>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lead} margin={{ left: 0, right: 8, top: 4 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="lead" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(v) => `day ${v}`} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={36} domain={[0.4, 0.8]} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`${Number(v).toFixed(2)} mm`, ({ arima: 'Trained ARIMA', blend: 'Persistence blend', climatology: 'Climatology' } as Record<string, string>)[String(n)]]} labelFormatter={(l) => `Lead ${l} days`} />
                <Line dataKey="climatology" stroke="var(--dim)" strokeDasharray="5 4" dot={false} strokeWidth={1.5} animationDuration={1200} />
                <Line dataKey="blend" stroke="var(--sun)" dot={false} strokeWidth={1.5} animationDuration={1400} />
                <Line dataKey="arima" stroke="var(--water)" dot={{ r: 3, strokeWidth: 0, fill: 'var(--water)' }} strokeWidth={2.5} animationDuration={1600} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <div className="card-primary grid grid-cols-2 gap-6 p-7">
          {[
            { l: 'Day-1 forecast error', v: lead[0]?.arima ?? 0, d: 2, u: 'mm' },
            { l: 'Skill over climatology', v: bt?.data.skill_vs_climatology_pct ?? 0, d: 1, u: '%' },
            { l: 'Storage model fit', v: 0.93, d: 2, u: 'r' },
            { l: 'Level curve error', v: 0.15, d: 2, u: 'm' },
          ].map((k) => (
            <div key={k.l}><div className="text-xs text-mut">{k.l}</div><div className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.03em]"><RollingNumber value={k.v} decimals={k.d} /><span className="ml-1 text-sm font-normal text-mut">{k.u}</span></div></div>
          ))}
        </div>
      </div>

      <ChartCard className="mt-4" title="Method, in four lines">
        <ol className="grid gap-4 text-[15px] leading-relaxed text-mut md:grid-cols-2">
          <li><b className="text-fg">1 · Reference ET.</b> FAO-56 Penman–Monteith from NASA POWER weather, dew point bias-corrected against the Surat station.</li>
          <li><b className="text-fg">2 · Crop need.</b> Kc = 1.457·NDVI − 0.1725 per zone, a 120 mm root-zone bucket for rain, 45 % canal-to-field efficiency.</li>
          <li><b className="text-fg">3 · Forecast.</b> Trained ARIMA for ET over 10 days, rain climatology, inflow recession from the calibrated rain-runoff model.</li>
          <li><b className="text-fg">4 · Decide.</b> A linear programme (PuLP/CBC) shares water across zones and days within canal capacity, the storage floor and a dry-season reserve. Only day 1 is advised.</li>
        </ol>
      </ChartCard>
    </Page>
  )
}
