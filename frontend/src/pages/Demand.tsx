import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceArea } from 'recharts'
import { api, decisionQuery } from '@/lib/api'
import { useReplay } from '@/lib/replay'
import { Page, PageHeader, ChartCard, tooltipStyle, axisTick, fmtDay } from '@/components/Page'
import { RollingNumber } from '@/components/RollingNumber'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { EASE } from '@/lib/device'

type KcRow = { month: number; kc_ndvi: number; kc_calendar: number; zone_id?: string }
type Ndvi = { zone_id: string; date: string; ndvi: number; kc_ndvi: number }
type DemandDay = { date: string; gross_mcm: number; etc_mm: number; nir_mm: number; kc: number }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const ZONES = ['A', 'B', 'C', 'D', 'E', 'F']

export function Demand() {
  const { date } = useReplay()
  const [zone, setZone] = useState('D')
  const { data: kc } = useQuery({ queryKey: ['kc-compare'], queryFn: () => api<{ by_zone: KcRow[]; command: KcRow[] }>('/demand/kc-compare') })
  const { data: ndvi } = useQuery({ queryKey: ['ndvi'], queryFn: () => api<Ndvi[]>('/ndvi/zones?start=2021-06-01&end=2023-12-31') })
  const { data: dem } = useQuery({ queryKey: ['demand-series'], queryFn: () => api<DemandDay[]>('/demand/series?start=2022-06-01&end=2023-06-30') })
  const { data: decN } = useQuery(decisionQuery({ date, kc_mode: 'ndvi' }))
  const { data: decC } = useQuery(decisionQuery({ date, kc_mode: 'calendar' }))

  const cmd = (kc?.data.command ?? []).map((r) => ({ ...r, m: MONTHS[r.month - 1] }))
  const zoneNdvi = useMemo(() => (ndvi?.data ?? []).filter((d) => d.zone_id === zone).filter((_, i) => i % 3 === 0), [ndvi, zone])
  const dryGap = cmd.filter((r) => r.month >= 2 && r.month <= 5)
  const gapPct = dryGap.length ? (1 - dryGap.reduce((s, r) => s + r.kc_ndvi, 0) / dryGap.reduce((s, r) => s + r.kc_calendar, 0)) * 100 : 0
  const n = decN?.data.recommendation, c = decC?.data.recommendation

  return (
    <Page>
      <PageHeader eyebrow="Crop water demand · six zones" title="What the crops need," accent="read from space." lede="MODIS sees how green each zone is every 16 days. Irriguard turns greenness (NDVI) into a crop factor and multiplies it by reference ET to get water need." />

      <div className="mt-10 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <ChartCard title="Satellite vs textbook crop factor" p="verified" note="Mean Kc by month across the command area, 2015–2026, on days with a cloud-free satellite view.">
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cmd} margin={{ left: 0, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="kcN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--crop)" stopOpacity={0.35} /><stop offset="1" stopColor="var(--crop)" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <ReferenceArea x1="Feb" x2="May" fill="var(--sun)" fillOpacity={0.07} />
                <XAxis dataKey="m" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={34} domain={[0.3, 0.9]} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v, n2) => [Number(v).toFixed(2), n2 === 'kc_ndvi' ? 'Satellite (NDVI)' : 'Crop calendar']} />
                <Area dataKey="kc_ndvi" stroke="var(--crop)" strokeWidth={2.5} fill="url(#kcN)" type="monotone" animationDuration={1500} />
                <Line dataKey="kc_calendar" stroke="var(--sun)" strokeWidth={2} strokeDasharray="5 4" dot={false} type="monotone" animationDuration={1800} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-5 text-xs text-mut"><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-crop" />Satellite NDVI (Kamble et al. 2013)</span><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-sun" />FAO-56 crop calendar (assumed)</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-sun/20" />Dry season</span></div>
        </ChartCard>

        <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, ease: EASE }} className="card-primary flex flex-col justify-between gap-6 p-7">
          <div>
            <div className="eyebrow">The finding</div>
            <div className="mt-4 text-[64px] font-semibold leading-none tracking-[-0.05em] text-crop"><RollingNumber value={Math.round(gapPct)} />%</div>
            <p className="mt-3 text-[15px] leading-relaxed text-mut">lower crop water use in Feb–May than the textbook calendar assumes. Fields are less green than a fully planted calendar, so a fixed plan over-releases.</p>
          </div>
          <div className="grid grid-cols-2 gap-4 border-t border-line pt-5">
            <div><div className="text-xs text-mut">Release on {fmtDay(date)}</div><div className="mt-1 text-sm">Satellite <b className="text-lg"><RollingNumber value={Math.round(n?.release_cumecs ?? 0)} /></b> m³/s</div><div className="text-sm text-mut">Calendar <RollingNumber value={Math.round(c?.release_cumecs ?? 0)} /> m³/s</div></div>
            <div><div className="text-xs text-mut">Demand that day</div><div className="mt-1 text-sm">Satellite <b className="text-lg"><RollingNumber value={n?.demand_mcm ?? 0} decimals={1} /></b> MCM</div><div className="text-sm text-mut">Calendar <RollingNumber value={c?.demand_mcm ?? 0} decimals={1} /> MCM</div></div>
          </div>
        </motion.div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Zone greenness through two seasons" p="verified" note="NDVI per zone, Jun 2021 – Dec 2023. Gaps are cloudy monsoon weeks." right={
          <div className="flex rounded-full bg-raised p-1 text-xs" role="tablist" aria-label="Zone">
            {ZONES.map((z) => (
              <button key={z} role="tab" aria-selected={zone === z} onClick={() => setZone(z)} className={`press relative rounded-full px-2.5 py-1 ${zone === z ? 'text-fg' : 'text-mut hover:text-fg'}`}>
                {zone === z && <motion.span layoutId="zone-pill" className="absolute inset-0 rounded-full bg-surface shadow-sm" transition={{ type: 'tween', duration: 0.25 }} />}
                <span className="relative">{z}</span>
              </button>
            ))}
          </div>
        }>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={zoneNdvi} margin={{ left: 0, right: 8, top: 4 }}>
                <defs><linearGradient id="nd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--crop)" stopOpacity={0.4} /><stop offset="1" stopColor="var(--crop)" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} minTickGap={60} tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={34} domain={[0.2, 0.9]} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => fmtDay(String(d))} formatter={(v, n2) => [Number(v).toFixed(2), n2 === 'ndvi' ? 'NDVI' : 'Kc']} />
                <Area key={zone} dataKey="ndvi" stroke="var(--crop)" strokeWidth={2} fill="url(#nd)" connectNulls={false} animationDuration={1000} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Command-area water need, 2022–23" p="model" note="Gross demand at the canal head (MCM/day): crop ET minus the rain the soil stores, divided by 45 % efficiency.">
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dem?.data ?? []} margin={{ left: 0, right: 8, top: 4 }}>
                <defs><linearGradient id="dm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--water)" stopOpacity={0.35} /><stop offset="1" stopColor="var(--water)" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} minTickGap={60} tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { month: 'short' })} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={34} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => fmtDay(String(d))} formatter={(v) => [`${Number(v).toFixed(1)} MCM`, 'Demand']} />
                <Area dataKey="gross_mcm" stroke="var(--water)" strokeWidth={2} fill="url(#dm)" animationDuration={1500} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard className="mt-4" title={`Zones on ${fmtDay(date)}`} p="model">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(decN?.data.zones ?? []).map((z, i) => (
            <motion.div key={z.zone_id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.5, ease: EASE }} className="rounded-2xl bg-raised p-4 shadow-sm">
              <div className="flex items-center justify-between"><span className="text-lg font-semibold">Zone {z.zone_id} <span className="text-xs font-normal text-dim">{z.canal.toUpperCase()}</span></span><ProvenanceBadge p={z.kc_source === 'ndvi' ? 'verified' : 'literature'} /></div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div><div className="text-xs text-mut">Kc</div><RollingNumber value={z.kc} decimals={2} /></div>
                <div><div className="text-xs text-mut">Crop ET</div><RollingNumber value={z.etc_mm} decimals={1} /> mm</div>
                <div><div className="text-xs text-mut">Demand</div><RollingNumber value={z.demand_mcm} decimals={2} /> MCM</div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface"><motion.div className="h-full rounded-full bg-crop" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (z.soil_mm / 120) * 100)}%` }} transition={{ duration: 1, ease: EASE }} /></div>
              <div className="mt-1 text-[11px] text-dim">Soil water {Math.round(z.soil_mm)} of 120 mm</div>
            </motion.div>
          ))}
        </div>
      </ChartCard>
    </Page>
  )
}
