import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, type Provenance } from '@/lib/api'
import { Page, PageHeader, ChartCard, tooltipStyle, axisTick } from '@/components/Page'
import { RollingNumber } from '@/components/RollingNumber'
import type { LiveStatus } from '@/lib/api'
import { EASE } from '@/lib/device'

type DS = { name: string; source: string; use: string; period: string; p: Provenance; detail: string }
const LADDER = [
  { p: 'verified' as Provenance, title: 'Measured', sub: 'satellites, gauges, the dam', color: '#2fd08a' },
  { p: 'literature' as Provenance, title: 'Published', sub: 'reports and research', color: '#f5a524' },
  { p: 'model' as Provenance, title: 'Modelled', sub: 'calculated by Irriguard', color: '#6b83ff' },
  { p: 'simulated' as Provenance, title: 'Stand-in', sub: 'until real data exists', color: '#a08bff' },
]
const DATASETS: DS[] = [
  { name: 'Ukai level & storage', source: 'India-WRIS (daily) + CWC weekly bulletin', use: 'Starting storage for every decision; calibration target', period: '2009 – May 2025', p: 'verified', detail: '3,700 daily readings to Dec 2023, then 71 weekly CWC readings · 7,414 MCM total, 6,730 usable' },
  { name: 'Gauge rainfall', source: 'IMD gridded 0.25°', use: 'Rain on fields and catchment', period: '2000 – 2025', p: 'verified', detail: '2000–2025, no gaps · primary rain' },
  { name: 'Satellite rainfall', source: 'GPM IMERG (NASA POWER)', use: 'Rain after 2025; cross-check of IMD', period: '2000 – 2026', p: 'verified', detail: 'monthly r 0.98 with IMD' },
  { name: 'Weather for reference ET', source: 'NASA POWER (MERRA-2, CERES)', use: 'FAO-56 Penman–Monteith ET', period: '2000 – 2026', p: 'verified', detail: '4 points · dew point bias-corrected vs Surat' },
  { name: 'Ground station check', source: 'NOAA GSOD, Surat', use: 'Bias check of reanalysis', period: '2000 – 2025', p: 'verified', detail: '9,238 days' },
  { name: 'Crop greenness (NDVI)', source: 'MODIS MOD13Q1.061 via AppEEARS', use: 'Crop factor per zone', period: '2014 – 2026, every 16 days', p: 'verified', detail: '6 zones × 274 composites · cloud-checked' },
  { name: 'Recent weather & 10-day forecast', source: 'Open-Meteo (ERA5 archive + weather-model forecast)', use: 'Fills Jul 2026 → today and feeds Today mode', period: 'Jul 2026 → today + 15 days', p: 'model', detail: 'calibrated to our ET0; rain reads low' },
  { name: 'Crop calendar & Kc tables', source: 'FAO-56 (Allen et al. 1998)', use: 'Fallback crop factor in cloudy weeks', period: 'fixed values', p: 'literature', detail: 'sugarcane, wheat, paddy, summer veg.' },
  { name: 'MDDL 82.30 m · dead storage 684 MCM', source: 'Gujarat NWRWS Ukai page, SANDRP 2006', use: 'Storage floor: nothing below it is released', period: 'fixed value', p: 'literature', detail: '' },
  { name: 'Canal capacities & allocation', source: 'Gujarat NWRWS Dept, IOSR-JMCE 2014, IJIRST 2015, SCET 2017', use: 'Release limits and the fixed-schedule baseline', period: 'fixed values', p: 'literature', detail: 'left bank 35 + 85.6, right bank 70.2 m³/s · 3,960 MCM a year' },
  { name: 'Inflow', source: 'Rain-runoff model', use: 'Water entering Ukai', period: '2000 – 2026, daily', p: 'model', detail: 'calibrated on observed storage, r 0.93' },
  { name: 'Canal releases (baseline)', source: 'Synthetic fixed schedule', use: 'Comparison only', period: 'one season replay', p: 'simulated', detail: 'no department records published' },
  { name: 'Zones and canal lines', source: 'Prototype geometry', use: 'Map and demand areas', period: 'fixed shapes', p: 'simulated', detail: 'not official boundaries' },
]

export function Data() {
  const { data: bt } = useQuery({ queryKey: ['backtest'], queryFn: () => api<{ mae_by_lead_mm: Record<string, number[]>; mae_10day_mm: Record<string, number>; skill_vs_climatology_pct: number; origins: number }>('/forecast/backtest') })
  const { data: live } = useQuery({ queryKey: ['live-status'], queryFn: () => api<LiveStatus>('/live/status') })
  const sk = live?.data.calibration?.forecast_skill_2023_2025
  const lead = bt ? bt.data.mae_by_lead_mm.arima.map((v, i) => ({ lead: i + 1, arima: v, blend: bt.data.mae_by_lead_mm.blend[i], climatology: bt.data.mae_by_lead_mm.climatology[i] })) : []

  return (
    <Page>
      <PageHeader eyebrow="Data & methods" title="Every number," accent="and where it came from." lede="Real measurements where they exist, published values where they don't, and models only where nothing else is possible. Each one is labelled on every screen." />

      {/* Trust ladder */}
      <section className="section-dark panel-xl -mx-4 mt-12 px-6 py-14 md:-mx-6 md:px-12">
        <div className="flex items-center gap-2 text-sm text-white/60"><span className="text-water">▶</span>How much to trust each number</div>
        <h2 className="mt-3 max-w-[820px] text-[clamp(30px,4vw,56px)] font-medium leading-[1.04] tracking-[-0.04em]">From measured to stand-in, <span className="text-white/50">left to right.</span></h2>
        <div className="mt-10 grid gap-4 lg:grid-cols-4">
          {LADDER.map((col, ci) => (
            <motion.div key={col.p} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: ci * 0.08, duration: 0.6, ease: EASE }} className="flex flex-col gap-3">
              <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3">
                <div><div className="text-lg font-medium">{col.title}</div><div className="text-xs text-white/50">{col.sub}</div></div>
                <span className="size-3 rounded-full" style={{ background: col.color }} />
              </div>
              {DATASETS.filter((d) => d.p === col.p).map((d) => (
                <div key={d.name} className="rounded-3xl bg-white/[0.06] p-5 ring-1 ring-white/10 transition-colors duration-300 hover:bg-white/[0.1]">
                  <div className="text-[15px] font-medium leading-snug">{d.name}</div>
                  <div className="mt-1 text-xs text-white/55">{d.source}</div>
                  <div className="mt-4 flex items-center gap-2 text-xs"><span className="rounded-full px-2 py-0.5 text-[11px] font-medium text-[#111]" style={{ background: col.color }}>{d.period}</span></div>
                  <div className="mt-3 text-[13px] leading-relaxed text-white/70">{d.use}{d.detail ? `. ${d.detail}` : ''}</div>
                </div>
              ))}
            </motion.div>
          ))}
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <ChartCard title="Forecast skill on years it never saw" p="model" loading={!lead.length} note={`ARIMA(2,0,1) on reference-ET anomalies, trained 2001–2019, tested on ${bt?.data.origins ?? '…'} forecasts in 2021–2025. Lower is better.`}>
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
            { l: 'Day-1 forecast error', v: lead[0]?.arima, d: 2, u: 'mm' },
            { l: 'Skill over climatology', v: bt?.data.skill_vs_climatology_pct, d: 1, u: '%' },
            { l: 'Storage model fit', v: 0.93, d: 2, u: 'r' },
            { l: 'Level curve error', v: 0.15, d: 2, u: 'm' },
          ].map((k) => (
            <div key={k.l}><div className="text-xs text-mut">{k.l}</div><div className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.03em]"><RollingNumber value={k.v} decimals={k.d} /><span className="ml-1 text-sm font-normal text-mut">{k.u}</span></div></div>
          ))}
        </div>
      </div>

      <ChartCard className="mt-4" title="Today mode: how good is the weather forecast?" p="model" note="Archived Open-Meteo forecasts compared with what IMD and our own ET measured, Jan 2023 – Dec 2025. Lower error is better.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { l: 'Rain error, forecast', v: sk?.rain_mae_mm_forecast, d: 1, u: 'mm/day' },
            { l: 'Rain error, "normal"', v: sk?.rain_mae_mm_climatology, d: 1, u: 'mm/day' },
            { l: 'ET error, forecast', v: sk?.et0_mae_mm_forecast_calibrated, d: 2, u: 'mm/day' },
            { l: 'ET error, "normal"', v: sk?.et0_mae_mm_climatology, d: 2, u: 'mm/day' },
          ].map((k) => (
            <div key={k.l} className="rounded-2xl bg-raised p-4"><div className="text-xs text-mut">{k.l}</div><div className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em]"><RollingNumber value={k.v} decimals={k.d} /><span className="ml-1 text-sm font-normal text-mut">{k.u}</span></div></div>
          ))}
        </div>
        <p className="mt-4 text-sm text-mut">Forecast rain is {sk ? Math.round((1 - sk.rain_mae_mm_forecast / sk.rain_mae_mm_climatology) * 100) : '…'}% closer to reality than assuming a normal day, and forecast ET {sk ? Math.round((1 - sk.et0_mae_mm_forecast_calibrated / sk.et0_mae_mm_climatology) * 100) : '…'}% closer. Open-Meteo’s rain at a single point reads lower than IMD’s area average, so rain-driven cuts are on the cautious side.</p>
      </ChartCard>

      <ChartCard className="mt-4" title="Method, in four lines">
        <ol className="grid gap-4 text-[15px] leading-relaxed text-mut md:grid-cols-2">
          <li><b className="text-fg">1 · Reference ET.</b> FAO-56 Penman–Monteith from NASA POWER weather, dew point bias-corrected against the Surat station.</li>
          <li><b className="text-fg">2 · Crop need.</b> Kc = 1.457·NDVI − 0.1725 per zone, a 120 mm root-zone bucket for rain, 45 % canal-to-field efficiency.</li>
          <li><b className="text-fg">3 · Forecast.</b> Trained ARIMA for ET over 10 days, rain climatology, inflow recession from the calibrated rain-runoff model.</li>
          <li><b className="text-fg">4 · Decide.</b> A linear programme (PuLP/CBC) shares water across zones and days within canal capacity, the dead-storage floor and a dry-season reserve. Assumed operating rules keep canals charged in season and let gates change only gradually. Only day 1 is advised.</li>
        </ol>
      </ChartCard>
    </Page>
  )
}
