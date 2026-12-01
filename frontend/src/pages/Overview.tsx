import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Area, Bar, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, CloudRain, Droplets, Gauge, Lock, ShieldCheck, Sun } from 'lucide-react'
import { api, decisionQuery, type WeatherDay, type ZoneDecision } from '@/lib/api'
import { shiftDate, useReplay } from '@/lib/replay'
import { CommandMap } from '@/components/CommandMap'
import { Panel } from '@/components/Panel'
import { CountUp } from '@/components/CountUp'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { ReplayPicker } from '@/components/ReplayPicker'
import { Ring } from '@/components/Ring'
import { Tank } from '@/components/Tank'

const CAP = { lbc: 110, rbc: 70 }
const fmtDate = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function Overview() {
  const { date } = useReplay()
  const { data: dec } = useQuery({ ...decisionQuery({ date }), placeholderData: keepPreviousData })
  const start = shiftDate(date, -150)
  const { data: wx } = useQuery({ queryKey: ['wx', start, date], queryFn: () => api<WeatherDay[]>(`/weather/daily?start=${start}&end=${date}`), placeholderData: keepPreviousData })

  const d = dec?.data
  const days = wx?.data ?? []
  const today = days[days.length - 1]
  const rain30 = days.slice(-30).reduce((s, x) => s + (x.command_rain_mm ?? 0), 0)
  const zoneMap = useMemo(() => Object.fromEntries((d?.zones ?? []).map((z) => [z.zone_id, z])) as Record<string, ZoneDecision>, [d])
  const rec = d?.recommendation
  const res = d?.reservoir
  const short = (d?.zones ?? []).filter((z) => z.stress !== 'low').length

  return (
    <div className="relative h-full overflow-hidden">
      <CommandMap zoneData={zoneMap} />

      <motion.header
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-4 px-6 pt-5"
      >
        <div>
          <div className="eyebrow flex items-center gap-2"><span className="size-1.5 animate-pulse rounded-full bg-crop" />Ukai · Tapi basin · Gujarat</div>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight">Release decision support</h1>
          <p className="text-sm text-mut">Recommends daily canal releases. Operators decide. Irriguard never controls the dam.</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <ReplayPicker />
          <div className="glass flex items-center gap-3 rounded-full px-3 py-1.5 text-xs text-mut">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-crop/80" />≥90% supplied</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-sun/80" />70–90%</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-alert/80" />&lt;70%</span>
            <span className="h-3 w-px bg-line" />
            <span>Height = demand</span>
          </div>
        </div>
      </motion.header>

      {/* Left: recommendation */}
      <div className="pointer-events-none absolute bottom-[212px] left-6 top-36 z-10 flex w-[340px] flex-col gap-3">
        <Panel delay={1.2} className="pointer-events-auto p-5">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Recommended release</span>
            <ProvenanceBadge p="model" />
          </div>
          <div className="mt-3 flex items-end gap-2">
            <span className="num text-6xl font-semibold leading-none text-fg"><CountUp value={rec?.release_cumecs ?? 0} delay={1.4} /></span>
            <span className="mb-1.5 text-sm text-mut">m³/s</span>
          </div>
          <div className="mt-5 space-y-3">
            {([
              { k: 'lbc', name: 'Left bank canal', c: 'bg-water' },
              { k: 'rbc', name: 'Right bank canal', c: 'bg-crop' },
            ] as const).map((x, i) => {
              const v = rec?.by_canal_cumecs[x.k] ?? 0
              return (
                <div key={x.k}>
                  <div className="flex justify-between text-xs"><span className="text-mut">{x.name}</span><span className="num">{v.toFixed(0)} <span className="text-dim">/ {CAP[x.k]} m³/s</span></span></div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-600">
                    <motion.div className={`h-full rounded-full ${x.c}`} initial={{ width: 0 }} animate={{ width: `${(v / CAP[x.k]) * 100}%` }} transition={{ duration: 1.2, delay: rec ? 0 : 1.6 + i * 0.15, ease: [0.16, 1, 0.3, 1] }} />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-5 flex items-center gap-4 rounded-xl bg-ink-900/60 p-3">
            <Ring value={rec?.demand_met ?? 0} size={64} stroke={6} color={(rec?.demand_met ?? 1) >= 0.9 ? 'var(--color-crop)' : (rec?.demand_met ?? 1) >= 0.7 ? 'var(--color-sun)' : 'var(--color-alert)'} delay={0.2}>
              <span className="num text-sm font-semibold"><CountUp value={(rec?.demand_met ?? 0) * 100} delay={0.2} />%</span>
            </Ring>
            <div className="text-xs leading-relaxed text-mut">
              <div className="text-sm font-medium text-fg">Demand met</div>
              <span className="num">{rec?.allocated_mcm.toFixed(1)}</span> of <span className="num">{rec?.demand_mcm.toFixed(1)}</span> MCM today{short ? `, ${short} zone${short > 1 ? 's' : ''} short` : ''}
            </div>
          </div>
          <AnimatePresence initial={false}>
            {(rec?.binding ?? []).map((b) => (
              <motion.div key={b} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-2 flex items-center gap-2 rounded-lg bg-sun/8 px-2.5 py-1.5 text-[11px] text-sun ring-1 ring-sun/20 ring-inset">
                <Lock className="size-3" />{b}
              </motion.div>
            ))}
          </AnimatePresence>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-dim"><ShieldCheck className="size-3.5" />Advisory only. Needs operator approval.</div>
        </Panel>
      </div>

      {/* Right: reservoir + KPIs */}
      <div className="pointer-events-none absolute bottom-[212px] right-6 top-36 z-10 flex w-[300px] flex-col gap-3">
        <Panel delay={1.35} className="pointer-events-auto p-4">
          <div className="flex items-center justify-between"><span className="eyebrow">Live storage</span><ProvenanceBadge p="simulated" /></div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="num text-3xl font-semibold"><CountUp value={res?.storage_pct ?? 0} decimals={1} delay={1.5} />%</span>
            <span className="num text-sm text-mut"><CountUp value={res?.storage_mcm ?? 0} delay={1.5} /> MCM</span>
          </div>
          <div className="mt-3"><Tank pct={res?.storage_pct ?? 0} mddlPct={5} /></div>
          <div className="mt-2 flex justify-between text-xs text-mut">
            <span className="num">Level {res?.level_m.toFixed(1)} m</span>
            {res && (
              <span className={`flex items-center gap-1 ${res.storage_change_7d_pct < 0 ? 'text-sun' : 'text-crop'}`}>
                {res.storage_change_7d_pct < 0 ? <ArrowDownRight className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}{res.storage_change_7d_pct.toFixed(1)}% / 7 d
              </span>
            )}
          </div>
        </Panel>
        <div className="grid grid-cols-2 gap-3">
          <Kpi delay={1.5} icon={<Sun className="size-4 text-sun" />} label="ET₀ today" value={today?.et0_mm ?? 0} decimals={1} unit="mm/d" p="verified" foot="FAO-56, NASA POWER" />
          <Kpi delay={1.6} icon={<CloudRain className="size-4 text-water" />} label="Rain, 30 d" value={rain30} unit="mm" p="verified" foot="GPM IMERG" />
          <Kpi delay={1.7} icon={<Droplets className="size-4 text-crop" />} label="Crop demand" value={rec?.demand_mcm ?? 0} decimals={1} unit="MCM/d" p="model" foot="Kc × ET₀, at canal head" />
          <Kpi delay={1.8} icon={<Gauge className="size-4 text-water" />} label="Inflow" value={res?.inflow_cumecs ?? 0} unit="m³/s" p="simulated" foot="rain-runoff model" />
        </div>
      </div>

      {/* Bottom: real ET0 vs rain up to the decision date */}
      <Panel delay={1.9} className="absolute inset-x-6 bottom-5 z-10 h-[188px] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="eyebrow">Command area · last 150 days</span>
            <ProvenanceBadge p="verified" />
          </div>
          <div className="flex gap-4 text-xs text-mut">
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-sun" />ET₀ FAO-56 (NASA POWER)</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-water" />Rain (GPM IMERG)</span>
          </div>
        </div>
        <div className="mt-2 h-[128px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={days} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="et" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6b84b" stopOpacity={0.45} /><stop offset="1" stopColor="#f6b84b" stopOpacity={0} /></linearGradient>
              </defs>
              <XAxis dataKey="date" ticks={days.filter((x) => x.date.endsWith('-01')).map((x) => x.date)} tickFormatter={(x) => new Date(x).toLocaleDateString('en-IN', { month: 'short' })} tick={{ fill: '#5c7488', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="r" tick={{ fill: '#5c7488', fontSize: 10 }} axisLine={false} tickLine={false} width={34} />
              <YAxis yAxisId="e" orientation="right" tick={{ fill: '#5c7488', fontSize: 10 }} axisLine={false} tickLine={false} width={24} domain={[0, 12]} />
              <Tooltip
                contentStyle={{ background: 'rgb(8 17 27 / 0.92)', border: '1px solid rgb(148 187 220 / 0.15)', borderRadius: 10, fontSize: 12 }}
                labelFormatter={(x) => fmtDate(String(x))}
                formatter={(v, n) => [`${Number(v).toFixed(1)} mm`, n === 'et0_mm' ? 'ET₀' : 'Rain']}
              />
              <Bar yAxisId="r" dataKey="command_rain_mm" fill="#3cc8f0" radius={[2, 2, 0, 0]} animationDuration={900} />
              <Area yAxisId="e" type="monotone" dataKey="et0_mm" stroke="#f6b84b" strokeWidth={2} fill="url(#et)" animationDuration={1200} />
              <ReferenceLine yAxisId="e" x={date} stroke="#b49cff" strokeDasharray="3 3" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  )
}

function Kpi({ icon, label, value, unit, decimals = 0, p, foot, delay }: { icon: React.ReactNode; label: string; value: number; unit: string; decimals?: number; p: 'verified' | 'simulated' | 'model'; foot: string; delay: number }) {
  return (
    <Panel delay={delay} className="pointer-events-auto p-3">
      <div className="flex items-center justify-between">{icon}<ProvenanceBadge p={p} /></div>
      <div className="mt-2 eyebrow">{label}</div>
      <div className="num mt-0.5 text-xl font-semibold"><CountUp value={value} decimals={decimals} delay={delay + 0.2} /> <span className="text-xs font-normal text-mut">{unit}</span></div>
      <div className="mt-1 truncate text-[10.5px] text-dim">{foot}</div>
    </Panel>
  )
}
