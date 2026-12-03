import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis, ComposedChart } from 'recharts'
import { api, decisionQuery } from '@/lib/api'
import { useReplay } from '@/lib/replay'
import { Page, PageHeader, ChartCard, Stat, tooltipStyle, axisTick, fmtDay } from '@/components/Page'
import { RollingNumber } from '@/components/RollingNumber'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { ReplayPicker } from '@/components/ReplayPicker'
import { EASE } from '@/lib/device'

type Obs = { date: string; level_m: number | null; live_storage_mcm: number | null }
type Sim = { date: string; storage_mcm: number; inflow_cumecs: number }
type Out = { date: string; outflow_cumecs: number }
import { DEAD_STORAGE_MCM as DEAD, GROSS_CAPACITY_MCM as CAP, LIVE_CAPACITY_MCM as LIVE } from '@/lib/canals'
const monYear = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const gross = (livePct: number) => DEAD + (livePct * LIVE) / 100
const LEVEL = [0.07285465418397714, -1.2763929414165525, 9.241488945542299, 77.2968631654408]
const levelAt = (mcm: number) => { const x = mcm / 1000; return ((LEVEL[0] * x + LEVEL[1]) * x + LEVEL[2]) * x + LEVEL[3] }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function Reservoir() {
  const { date } = useReplay()
  const { data: obs } = useQuery({ queryKey: ['obs'], queryFn: () => api<Obs[]>('/reservoir/observed') })
  const { data: sim } = useQuery({ queryKey: ['sim'], queryFn: () => api<Sim[]>('/reservoir/series?start=2009-01-01&end=2025-05-31') })
  const { data: out } = useQuery({ queryKey: ['outflow'], queryFn: () => api<Out[]>('/releases/inferred?start=2019-01-01&end=2023-12-31') })
  const { data: dec } = useQuery(decisionQuery({ date }))
  const [hover, setHover] = useState<{ date: string; pct: number } | null>(null)

  const series = useMemo(() => (obs?.data ?? []).filter((d) => d.live_storage_mcm != null).map((d) => ({ date: d.date, pct: ((d.live_storage_mcm! - DEAD) / LIVE) * 100, mcm: d.live_storage_mcm! })), [obs])
  const fit = useMemo(() => {
    const s = new Map((sim?.data ?? []).map((d) => [d.date, d.storage_mcm]))
    return series.filter((_, i) => i % 3 === 0).map((d) => ({ date: d.date, observed: d.mcm, model: s.get(d.date) ?? null }))
  }, [series, sim])
  const scatter = useMemo(() => (obs?.data ?? []).filter((d) => d.level_m && d.live_storage_mcm).filter((_, i) => i % 4 === 0).map((d) => ({ s: d.live_storage_mcm!, l: d.level_m! })), [obs])
  const curve = useMemo(() => Array.from({ length: 40 }, (_, i) => { const s = 800 + (i * (CAP - 800)) / 39; return { s, l: levelAt(s) } }), [])
  const seasonal = useMemo(() => {
    const acc = Array.from({ length: 12 }, () => ({ n: 0, v: 0 }))
    series.forEach((d) => { const m = new Date(d.date).getUTCMonth(); acc[m].n++; acc[m].v += d.pct })
    return acc.map((a, i) => ({ m: MONTHS[i], pct: a.n ? a.v / a.n : 0 }))
  }, [series])
  const res = dec?.data.reservoir
  const shown = hover ?? (res ? { date, pct: res.storage_pct } : null)

  return (
    <div className="dark min-h-screen bg-bg text-fg">
    <Page>
      <PageHeader eyebrow="Ukai Reservoir · Tapi" title="The reservoir," accent="since 2009, in real data." lede={`${series.length.toLocaleString('en-IN')} real readings of level and storage: daily from India-WRIS until Dec 2023, weekly from the CWC bulletin until May 2025. The big number is the share of usable water left; the 684 MCM below the outlets is never counted.`} right={<ReplayPicker />} />

      {/* Water-column hero */}
      <motion.section initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.2, ease: EASE }} className="grain-blue panel-xl relative mt-10 overflow-hidden text-white shadow-[0_40px_120px_-40px_rgb(61_90_254/0.55)]">
        <div className="absolute left-6 top-6 z-10 md:left-10 md:top-9">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-white/60">Usable storage <ProvenanceBadge p="verified" className="text-white" /></div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-[clamp(56px,8vw,112px)] font-semibold leading-none tracking-[-0.05em]"><RollingNumber value={shown?.pct} decimals={1} /></span>
            <span className="text-2xl text-white/70">%</span>
          </div>
          <div className="mt-2 text-sm text-white/70">{shown ? `${fmtDay(shown.date)} · ${Math.round(gross(shown.pct ?? 0)).toLocaleString('en-IN')} MCM total · level ${levelAt(gross(shown.pct ?? 0)).toFixed(1)} m` : '…'}</div>
        </div>
        <div className="h-[500px] pt-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 0, right: 0, left: 0, bottom: 0 }} onMouseMove={(e) => { const i = Number(e?.activeIndex); const p = Number.isFinite(i) ? series[i] : undefined; if (p) setHover({ date: p.date, pct: p.pct }) }} onMouseLeave={() => setHover(null)}>
              <defs>
                <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity={0.55} /><stop offset="1" stopColor="#ffffff" stopOpacity={0.08} /></linearGradient>
              </defs>
              <YAxis hide domain={[0, 104]} />
              <XAxis dataKey="date" hide />
              <Tooltip content={() => null} cursor={{ stroke: 'rgba(255,255,255,.6)', strokeWidth: 1 }} />
              <ReferenceLine y={100} stroke="rgba(255,255,255,.55)" strokeDasharray="5 6" label={{ value: 'Full level 105.16 m · 6,730 MCM usable', fill: '#fff', fontSize: 11, position: 'insideTopRight' }} />
              <ReferenceLine y={1} stroke="#ffd27a" strokeDasharray="5 6" label={{ value: 'Dead storage below 82.30 m (684 MCM)', fill: '#ffd27a', fontSize: 11, position: 'insideTopRight' }} />
              <Area type="monotone" dataKey="pct" stroke="#ffffff" strokeWidth={1.5} fill="url(#water)" animationDuration={2200} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="absolute right-6 top-8 text-right text-[11px] leading-relaxed text-white/55 md:right-10"><div>{series.length ? `${monYear(series[0].date)} → ${monYear(series[series.length - 1].date)}` : ''}</div><div>Hover to read any day</div></div>
      </motion.section>

      <div className="mt-6 grid gap-4 md:grid-cols-4">
        {[
          { l: 'Usable (live) storage', v: LIVE, u: 'MCM', f: '7,414 total − 684 dead · Gujarat NWRWS' },
          { l: 'Dead storage', v: DEAD, u: 'MCM', f: 'below 82.30 m, cannot be released' },
          { l: 'Full reservoir level', v: 105.16, d: 2, u: 'm', f: 'India-WRIS' },
          { l: 'Typical June low', v: series.length ? seasonal[5]?.pct : undefined, d: 0, u: '% of usable', f: 'mean of observed Junes' },
        ].map((k) => (
          <div key={k.l} className="card lift p-5"><Stat label={k.l} foot={k.f}><RollingNumber value={k.v} decimals={k.d ?? 0} /><span className="ml-1 text-base font-normal text-mut">{k.u}</span></Stat></div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Inflow model vs real storage" p="model" loading={!fit.length} note="Rain-runoff model on IMD catchment rain, calibrated to the observed series. r = 0.93, typical error 782 MCM (10.5 % of capacity).">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={fit} margin={{ left: 0, right: 8, top: 4 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="date" tick={axisTick} tickFormatter={(d) => String(d).slice(0, 4)} minTickGap={50} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => fmtDay(String(d))} formatter={(v, n) => [`${Math.round(Number(v)).toLocaleString('en-IN')} MCM`, n === 'observed' ? 'Observed' : 'Model']} />
                <Line dataKey="observed" stroke="var(--water)" dot={false} strokeWidth={1.8} animationDuration={1600} />
                <Line dataKey="model" stroke="var(--sun)" dot={false} strokeWidth={1.4} strokeDasharray="4 3" animationDuration={1800} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex gap-5 text-xs text-mut"><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-water" />Observed (India-WRIS, CWC)</span><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-sun" />Model</span></div>
        </ChartCard>

        <ChartCard title="Level vs storage" p="verified" loading={!scatter.length} note="Each dot is a real day. The line is the cubic Irriguard fitted to turn storage into level (error 0.15 m).">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart margin={{ left: 0, right: 8, top: 4 }}>
                <CartesianGrid stroke="var(--line)" />
                <XAxis type="number" dataKey="s" domain={[0, 7600]} tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <YAxis type="number" dataKey="l" domain={[82, 106]} tick={axisTick} axisLine={false} tickLine={false} width={36} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [n === 'l' ? `${Number(v).toFixed(2)} m` : `${Math.round(Number(v))} MCM`, n === 'l' ? 'Level' : 'Storage']} />
                <Scatter data={scatter} fill="var(--water)" fillOpacity={0.25} animationDuration={1200} />
                <Line data={curve} dataKey="l" stroke="var(--fg)" strokeWidth={2} dot={false} type="monotone" animationDuration={1600} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="The yearly cycle" p="verified" loading={!series.length} note="Mean usable storage by month (% of 6,730 MCM). Full after the monsoon, drawn down through the dry season.">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={seasonal} margin={{ left: 0, right: 0, top: 4 }}>
                <XAxis dataKey="m" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={32} domain={[0, 100]} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--line)' }} formatter={(v) => [`${Number(v).toFixed(0)} % full`, 'Mean']} />
                <Bar dataKey="pct" fill="var(--water)" radius={[8, 8, 3, 3]} animationDuration={1300} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Water leaving the dam" p="model" loading={!out} note="Inferred from real storage changes, modelled inflow and evaporation. Includes hydropower; not department records.">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={(out?.data ?? []).filter((_, i) => i % 2 === 0)} margin={{ left: 0, right: 8, top: 4 }}>
                <defs><linearGradient id="outf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--water)" stopOpacity={0.4} /><stop offset="1" stopColor="var(--water)" stopOpacity={0} /></linearGradient></defs>
                <XAxis dataKey="date" tick={axisTick} tickFormatter={(d) => String(d).slice(0, 4)} minTickGap={50} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => fmtDay(String(d))} formatter={(v) => [`${Math.round(Number(v))} m³/s`, 'Outflow (7-day)']} />
                <Area dataKey="outflow_cumecs" stroke="var(--water)" fill="url(#outf)" strokeWidth={1.5} animationDuration={1500} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </Page>
    </div>
  )
}
