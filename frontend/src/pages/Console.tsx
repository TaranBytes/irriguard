import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Area, Bar, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, CloudRain, Droplets, Gauge, Lock, ShieldCheck, Sun } from 'lucide-react'
import { api, decisionQuery, type WeatherDay, type ZoneDecision } from '@/lib/api'
import { shiftDate, useReplay } from '@/lib/replay'
import { CommandMap } from '@/components/CommandMap'
import { CountUp } from '@/components/CountUp'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { ReplayPicker } from '@/components/ReplayPicker'
import { Reveal } from '@/components/Reveal'
import { Ring } from '@/components/Ring'
import { Tank } from '@/components/Tank'

const CAP = { lbc: 110, rbc: 70 }
const fmtDate = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const metColor = (m: number) => (m >= 0.9 ? 'var(--crop)' : m >= 0.7 ? 'var(--sun)' : 'var(--alert)')

export function Console() {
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
  const shortZones = (d?.zones ?? []).filter((z) => z.stress !== 'low')
  const met = rec?.demand_met ?? 0

  const headline = !rec ? '' : met >= 0.999 ? 'All six zones get what they need.' : `${Math.round(met * 100)}% of crop demand met. ${shortZones.length} zone${shortZones.length === 1 ? '' : 's'} short.`

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-16 pt-24 md:px-6">
      {/* Headline */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="eyebrow flex items-center gap-2"><span className="size-1.5 rounded-full bg-crop" />Ukai Reservoir · Tapi basin · Gujarat</div>
          <h1 className="mt-3 text-[clamp(36px,5.2vw,76px)] font-normal leading-[0.98] tracking-[-0.045em]">
            Release{' '}
            <span className="serif-accent text-[1.08em]"><CountUp value={rec?.release_cumecs ?? 0} delay={0.3} /> m³/s</span>{' '}
            today.
          </h1>
          <AnimatePresence mode="wait">
            <motion.p key={headline} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mt-3 text-lg text-mut">{headline}</motion.p>
          </AnimatePresence>
        </div>
        <div className="flex flex-col items-end gap-2">
          <ReplayPicker />
          <span className="flex items-center gap-1.5 text-xs text-dim"><ShieldCheck className="size-3.5" />Advisory only. Operators decide.</span>
        </div>
      </div>

      {/* Bento */}
      <div className="mt-8 grid grid-cols-12 gap-4">
        <Reveal y={20} className="relative col-span-12 h-[520px] overflow-hidden rounded-[28px] bg-[#0c1117] lg:col-span-8 lg:h-auto lg:min-h-[520px]">
          <CommandMap zoneData={zoneMap} />
          <div className="glass absolute left-4 top-4 z-10 flex items-center gap-3 rounded-full px-3.5 py-2 text-xs text-fg">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-crop" />≥90%</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-sun" />70–90%</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-alert" />&lt;70% supplied</span>
            <span className="h-3 w-px bg-line" />
            <span className="text-mut">Height = demand</span>
          </div>
          <div className="glass absolute bottom-4 left-4 z-10 rounded-2xl px-3.5 py-2.5 text-xs text-mut">
            Schematic river and canals · prototype zones, not official boundaries
          </div>
        </Reveal>

        <div className="col-span-12 grid gap-4 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
          <Reveal delay={0.1} className="card p-6">
            <div className="flex items-center justify-between"><span className="eyebrow">Canal releases</span><ProvenanceBadge p="model" /></div>
            <div className="mt-5 space-y-4">
              {([['lbc', 'Left bank canal', 'bg-water'], ['rbc', 'Right bank canal', 'bg-crop']] as const).map(([k, name, c]) => {
                const v = rec?.by_canal_cumecs[k] ?? 0
                return (
                  <div key={k}>
                    <div className="flex items-baseline justify-between"><span className="text-sm text-mut">{name}</span><span className="num text-lg font-semibold">{v.toFixed(0)}<span className="text-sm font-normal text-dim"> / {CAP[k]} m³/s</span></span></div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-raised">
                      <motion.div className={`h-full rounded-full ${c}`} initial={{ width: 0 }} animate={{ width: `${(v / CAP[k]) * 100}%` }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-6 flex items-center gap-4 rounded-2xl bg-raised p-4">
              <Ring value={met} size={68} stroke={7} color={metColor(met)} delay={0.2}>
                <span className="num text-sm font-semibold"><CountUp value={met * 100} delay={0.2} />%</span>
              </Ring>
              <div className="text-sm leading-relaxed text-mut">
                <div className="font-medium text-fg">Demand met</div>
                <span className="num">{rec?.allocated_mcm.toFixed(1)}</span> of <span className="num">{rec?.demand_mcm.toFixed(1)}</span> MCM today
              </div>
            </div>
            <AnimatePresence initial={false}>
              {(rec?.binding ?? []).map((b) => (
                <motion.div key={b} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-2.5 flex items-center gap-2 rounded-xl bg-sun/10 px-3 py-2 text-xs text-sun">
                  <Lock className="size-3.5" />{b}
                </motion.div>
              ))}
            </AnimatePresence>
          </Reveal>

          <Reveal delay={0.2} className="card flex flex-col p-6">
            <div className="flex items-center justify-between"><span className="eyebrow">Live storage</span><ProvenanceBadge p="simulated" /></div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="num text-4xl font-semibold"><CountUp value={res?.storage_pct ?? 0} decimals={1} delay={0.3} />%</span>
              <span className="num text-sm text-mut"><CountUp value={res?.storage_mcm ?? 0} delay={0.3} /> MCM</span>
            </div>
            <div className="mt-4 h-24"><Tank pct={res?.storage_pct ?? 0} mddlPct={5} /></div>
            <div className="mt-3 flex justify-between text-xs text-mut">
              <span className="num">Level {res?.level_m.toFixed(1)} m</span>
              {res && (
                <span className={`flex items-center gap-1 ${res.storage_change_7d_pct < 0 ? 'text-sun' : 'text-crop'}`}>
                  {res.storage_change_7d_pct < 0 ? <ArrowDownRight className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}{res.storage_change_7d_pct.toFixed(1)}% in 7 days
                </span>
              )}
            </div>
          </Reveal>
        </div>

        {/* KPI row */}
        {[
          { icon: <Sun className="size-5 text-sun" />, label: 'Reference ET today', v: today?.et0_mm ?? 0, d: 1, unit: 'mm', p: 'verified' as const, foot: 'FAO-56 · NASA POWER' },
          { icon: <CloudRain className="size-5 text-water" />, label: 'Rain, last 30 days', v: rain30, d: 0, unit: 'mm', p: 'verified' as const, foot: 'GPM IMERG' },
          { icon: <Droplets className="size-5 text-crop" />, label: 'Crop demand', v: rec?.demand_mcm ?? 0, d: 1, unit: 'MCM', p: 'model' as const, foot: 'Kc × ET, at canal head' },
          { icon: <Gauge className="size-5 text-water" />, label: 'Inflow', v: res?.inflow_cumecs ?? 0, d: 0, unit: 'm³/s', p: 'simulated' as const, foot: 'rain-runoff model' },
        ].map((k, i) => (
          <Reveal key={k.label} delay={0.1 + i * 0.06} className="card col-span-6 p-5 lg:col-span-3">
            <div className="flex items-center justify-between">{k.icon}<ProvenanceBadge p={k.p} /></div>
            <div className="mt-5 text-sm text-mut">{k.label}</div>
            <div className="num mt-1 text-[34px] font-semibold leading-none"><CountUp value={k.v} decimals={k.d} delay={0.3} /><span className="ml-1 text-base font-normal text-mut">{k.unit}</span></div>
            <div className="mt-2 text-xs text-dim">{k.foot}</div>
          </Reveal>
        ))}

        {/* Zones */}
        <Reveal className="card col-span-12 p-6 lg:col-span-5">
          <div className="flex items-center justify-between"><span className="eyebrow">Zones today</span><ProvenanceBadge p="model" /></div>
          <div className="mt-4 space-y-3.5">
            {(d?.zones ?? []).map((z, i) => (
              <div key={z.zone_id} className="grid grid-cols-[52px_1fr_64px] items-center gap-3">
                <div className="text-sm"><span className="font-semibold">{z.zone_id}</span> <span className="text-xs text-dim">{z.canal.toUpperCase()}</span></div>
                <div className="relative h-7 overflow-hidden rounded-lg bg-raised">
                  <motion.div className="absolute inset-y-0 left-0 rounded-lg opacity-25" style={{ background: metColor(z.met) }} initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 0.8, delay: i * 0.05 }} />
                  <motion.div className="absolute inset-y-0 left-0 rounded-lg" style={{ background: metColor(z.met) }} initial={{ width: 0 }} animate={{ width: `${z.met * 100}%` }} transition={{ duration: 1.1, delay: 0.2 + i * 0.05, ease: [0.16, 1, 0.3, 1] }} />
                  <span className="num absolute inset-y-0 left-2.5 flex items-center text-xs font-medium text-white mix-blend-luminosity">{z.allocated_mcm.toFixed(2)} / {z.demand_mcm.toFixed(2)} MCM</span>
                </div>
                <div className="num text-right text-sm font-semibold" style={{ color: metColor(z.met) }}>{Math.round(z.met * 100)}%</div>
              </div>
            ))}
          </div>
        </Reveal>

        {/* Weather chart */}
        <Reveal delay={0.1} className="card col-span-12 p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3"><span className="eyebrow">Last 150 days</span><ProvenanceBadge p="verified" /></div>
            <div className="flex gap-4 text-xs text-mut">
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-sun" />Reference ET, mm/day</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-water" />Rain, mm/day</span>
            </div>
          </div>
          <div className="mt-4 h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={days} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="et" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--sun)" stopOpacity={0.35} /><stop offset="1" stopColor="var(--sun)" stopOpacity={0} /></linearGradient>
                </defs>
                <XAxis dataKey="date" ticks={days.filter((x) => x.date.endsWith('-01')).map((x) => x.date)} tickFormatter={(x) => new Date(x).toLocaleDateString('en-IN', { month: 'short' })} tick={{ fill: 'var(--dim)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="r" tick={{ fill: 'var(--dim)', fontSize: 11 }} axisLine={false} tickLine={false} width={32} />
                <YAxis yAxisId="e" orientation="right" tick={{ fill: 'var(--dim)', fontSize: 11 }} axisLine={false} tickLine={false} width={24} domain={[0, 12]} />
                <Tooltip contentStyle={{ background: 'var(--raised)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 12 }} labelFormatter={(x) => fmtDate(String(x))} formatter={(v, n) => [`${Number(v).toFixed(1)} mm`, n === 'et0_mm' ? 'Reference ET' : 'Rain']} />
                <Bar yAxisId="r" dataKey="command_rain_mm" fill="var(--water)" radius={[3, 3, 0, 0]} animationDuration={900} />
                <Area yAxisId="e" type="monotone" dataKey="et0_mm" stroke="var(--sun)" strokeWidth={2.2} fill="url(#et)" animationDuration={1200} />
                <ReferenceLine yAxisId="e" x={date} stroke="var(--sim)" strokeDasharray="4 4" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Reveal>
      </div>
    </div>
  )
}
