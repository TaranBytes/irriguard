import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { Area, Bar, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, CloudRain, Droplets, Gauge, ShieldCheck, Sun } from 'lucide-react'
import { api, type WeatherDay } from '@/lib/api'
import { demoRecommendation as rec, demoReservoir as res, demoZones } from '@/lib/demo'
import { CommandMap } from '@/components/CommandMap'
import { Panel } from '@/components/Panel'
import { CountUp } from '@/components/CountUp'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { Ring } from '@/components/Ring'
import { Tank } from '@/components/Tank'

const fmtDate = (s: string) => new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export function Overview() {
  // Real data: last full ET0 window (NASA POWER radiation ends 29 Jun 2026)
  const { data: wx } = useQuery({ queryKey: ['wx', 'season'], queryFn: () => api<WeatherDay[]>('/weather/daily?start=2026-02-01&end=2026-09-14') })
  const days = wx?.data ?? []
  const etDays = days.filter((d) => d.et0_mm != null)
  const lastEt = etDays[etDays.length - 1]
  const rain30 = days.slice(-30).reduce((s, d) => s + (d.command_rain_mm ?? 0), 0)
  const lastRainDate = days[days.length - 1]?.date
  const totalDemand = Object.values(demoZones).reduce((s, z) => s + z.demandMcm, 0)
  const highZones = Object.values(demoZones).filter((z) => z.stress === 'high').length

  return (
    <div className="relative h-full overflow-hidden">
      <CommandMap />

      {/* Top bar */}
      <motion.header
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-4 px-6 pt-5"
      >
        <div>
          <div className="eyebrow flex items-center gap-2"><span className="size-1.5 animate-pulse rounded-full bg-crop" />Ukai · Tapi basin · Gujarat</div>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight">Release decision support</h1>
          <p className="text-sm text-mut">Recommends daily canal releases. Operators decide. Irriguard never controls the dam.</p>
        </div>
        <div className="glass flex items-center gap-3 rounded-full px-3 py-1.5 text-xs text-mut">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-crop/80" />Low</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-sun/80" />Moderate</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-alert/80" />High stress</span>
          <span className="h-3 w-px bg-line" />
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-water" />Canal flow</span>
        </div>
      </motion.header>

      {/* Left: recommendation */}
      <div className="pointer-events-none absolute bottom-[212px] left-6 top-36 z-10 flex w-[340px] flex-col gap-3">
        <Panel delay={1.2} className="pointer-events-auto p-5">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Recommended release · today</span>
            <ProvenanceBadge p="simulated" />
          </div>
          <div className="mt-3 flex items-end gap-2">
            <span className="num text-6xl font-semibold leading-none text-fg"><CountUp value={rec.releaseCumecs} delay={1.4} /></span>
            <span className="mb-1.5 text-sm text-mut">m³/s</span>
          </div>
          <div className="mt-5 space-y-3">
            {[
              { name: 'Left bank canal', v: rec.lbcCumecs, c: 'bg-water' },
              { name: 'Right bank canal', v: rec.rbcCumecs, c: 'bg-crop' },
            ].map((x, i) => (
              <div key={x.name}>
                <div className="flex justify-between text-xs"><span className="text-mut">{x.name}</span><span className="num">{x.v} m³/s</span></div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-600">
                  <motion.div className={`h-full rounded-full ${x.c}`} initial={{ width: 0 }} animate={{ width: `${(x.v / rec.canalCapacityCumecs) * 100}%` }} transition={{ duration: 1.4, delay: 1.6 + i * 0.15, ease: [0.16, 1, 0.3, 1] }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-4 rounded-xl bg-ink-900/60 p-3">
            <Ring value={rec.demandMet} size={64} stroke={6} color="var(--color-crop)" delay={1.8}>
              <span className="num text-sm font-semibold"><CountUp value={rec.demandMet * 100} delay={1.8} />%</span>
            </Ring>
            <div className="text-xs leading-relaxed text-mut">
              <div className="text-sm font-medium text-fg">Demand met</div>
              Within canal capacity of {rec.canalCapacityCumecs} m³/s and above MDDL.
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-dim"><ShieldCheck className="size-3.5" />Advisory only. Needs operator approval.</div>
        </Panel>
      </div>

      {/* Right: reservoir + KPIs */}
      <div className="pointer-events-none absolute bottom-[212px] right-6 top-36 z-10 flex w-[300px] flex-col gap-3">
        <Panel delay={1.35} className="pointer-events-auto p-4">
          <div className="flex items-center justify-between"><span className="eyebrow">Live storage</span><ProvenanceBadge p="simulated" /></div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="num text-3xl font-semibold"><CountUp value={res.storagePct} decimals={1} delay={1.5} />%</span>
            <span className="num text-sm text-mut"><CountUp value={res.storageMcm} delay={1.5} /> MCM</span>
          </div>
          <div className="mt-3"><Tank pct={res.storagePct} /></div>
          <div className="mt-2 flex justify-between text-xs text-mut">
            <span className="num">Level {res.levelM} m</span>
            <span className="flex items-center gap-1 text-sun"><ArrowDownRight className="size-3.5" />{res.storageTrend7d}% / 7 d</span>
          </div>
        </Panel>
        <div className="grid grid-cols-2 gap-3">
          <Kpi delay={1.5} icon={<Sun className="size-4 text-sun" />} label="ET₀ latest" value={lastEt?.et0_mm ?? 0} decimals={1} unit="mm/d" p="verified" foot={lastEt ? fmtDate(lastEt.date) : '…'} />
          <Kpi delay={1.6} icon={<CloudRain className="size-4 text-water" />} label="Rain, 30 d" value={rain30} unit="mm" p="verified" foot={lastRainDate ? `to ${fmtDate(lastRainDate)}` : '…'} />
          <Kpi delay={1.7} icon={<Droplets className="size-4 text-crop" />} label="Crop demand" value={totalDemand} decimals={1} unit="MCM/d" p="simulated" foot={`${highZones} zone high stress`} />
          <Kpi delay={1.8} icon={<Gauge className="size-4 text-water" />} label="Inflow" value={res.inflowCumecs} unit="m³/s" p="simulated" foot="7-day mean" />
        </div>
      </div>

      {/* Bottom: real ET0 vs rain */}
      <Panel delay={1.9} className="absolute inset-x-6 bottom-5 z-10 h-[188px] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="eyebrow">Command area · ET₀ vs rainfall, 2026</span>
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
              <XAxis dataKey="date" ticks={days.filter((d) => d.date.endsWith('-01')).map((d) => d.date)} tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { month: 'short' })} tick={{ fill: '#5c7488', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="r" tick={{ fill: '#5c7488', fontSize: 10 }} axisLine={false} tickLine={false} width={34} />
              <YAxis yAxisId="e" orientation="right" hide domain={[0, 12]} />
              <Tooltip
                contentStyle={{ background: 'rgb(8 17 27 / 0.92)', border: '1px solid rgb(148 187 220 / 0.15)', borderRadius: 10, fontSize: 12 }}
                labelFormatter={(d) => fmtDate(String(d))}
                formatter={(v, n) => [`${Number(v).toFixed(1)} mm`, n === 'et0_mm' ? 'ET₀' : 'Rain']}
              />
              <Bar yAxisId="r" dataKey="command_rain_mm" fill="#3cc8f0" radius={[2, 2, 0, 0]} animationDuration={1600} animationBegin={2100} />
              <Area yAxisId="e" type="monotone" dataKey="et0_mm" stroke="#f6b84b" strokeWidth={2} fill="url(#et)" animationDuration={2000} animationBegin={2000} connectNulls={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  )
}

function Kpi({ icon, label, value, unit, decimals = 0, p, foot, delay }: { icon: React.ReactNode; label: string; value: number; unit: string; decimals?: number; p: 'verified' | 'simulated'; foot: string; delay: number }) {
  return (
    <Panel delay={delay} className="pointer-events-auto p-3">
      <div className="flex items-center justify-between">{icon}<ProvenanceBadge p={p} /></div>
      <div className="mt-2 eyebrow">{label}</div>
      <div className="num mt-0.5 text-xl font-semibold"><CountUp value={value} decimals={decimals} delay={delay + 0.2} /> <span className="text-xs font-normal text-mut">{unit}</span></div>
      <div className="mt-1 truncate text-[10.5px] text-dim">{foot}</div>
    </Panel>
  )
}
