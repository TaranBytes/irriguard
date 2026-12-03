import { useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Area, Bar, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import { LiveStrip } from '@/components/LiveStrip'
import { ArrowDownRight, ArrowUpRight, CloudRain, Droplets, Gauge, Lock, ShieldCheck, Sun, X } from 'lucide-react'
import { api, decisionQuery, type WeatherDay, type ZoneDecision } from '@/lib/api'
import { shiftDate, useReplay } from '@/lib/replay'
import { CommandMap, needColor, type MapMode } from '@/components/CommandMap'
import { RollingNumber, rnd } from '@/components/RollingNumber'
import { CAP, CANAL_NAME } from '@/lib/canals'
import { CursorLight } from '@/components/Motion'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { ReplayPicker } from '@/components/ReplayPicker'
import { Reveal } from '@/components/Reveal'
import { Ring } from '@/components/Ring'
import { Tank } from '@/components/Tank'

const fmtDate = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const metColor = (m: number) => (m >= 0.9 ? 'var(--crop)' : m >= 0.7 ? 'var(--sun)' : 'var(--alert)')

export function Console() {
  const { date } = useReplay()
  const [mapMode, setMapMode] = useState<MapMode>('need')
  const [kcMode, setKcMode] = useState<'ndvi' | 'calendar'>('ndvi')
  const { data: dec, isFetching } = useQuery({ ...decisionQuery({ date, kc_mode: kcMode }), placeholderData: keepPreviousData })
  const [hovered, setHovered] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const start = shiftDate(date, -150)
  const { data: wx } = useQuery({ queryKey: ['wx', start, date], queryFn: () => api<WeatherDay[]>(`/weather/daily?start=${start}&end=${date}`), placeholderData: keepPreviousData })

  const d = dec?.data
  const days = wx?.data ?? []
  const today = days[days.length - 1]
  const rain30 = days.slice(-30).reduce((s, x) => s + (x.command_rain_mm ?? 0), 0)
  const rainSources = new Set(days.slice(-30).map((x) => x.rain_source))
  const hasImerg = rainSources.has('IMERG') || rainSources.has('IMERG (IMD-scaled)')
  const rainFoot = [rainSources.has('IMD') && 'IMD gauge grid', hasImerg && 'GPM IMERG satellite', rainSources.has('Open-Meteo archive') && 'Open-Meteo'].filter(Boolean).join(' + ')
  const rainProv = rainSources.has('Open-Meteo archive') ? ('model' as const) : ('verified' as const)
  const etLive = today?.et0_source === 'Open-Meteo'
  const chartHasLive = days.some((x) => x.et0_source === 'Open-Meteo')
  const zoneMap = useMemo(() => Object.fromEntries((d?.zones ?? []).map((z) => [z.zone_id, z])) as Record<string, ZoneDecision>, [d])
  const rec = d?.recommendation
  const res = d?.reservoir
  const shortZones = (d?.zones ?? []).filter((z) => z.stress !== 'low')
  const met = rec?.demand_met ?? 0
  const capTotal = CAP.lbc + CAP.rbc
  const used = rec ? rec.release_cumecs / capTotal : 0
  const sel = selected ? zoneMap[selected] : undefined
  const focus = hovered ?? selected

  const headline = !rec ? '' : met >= 0.999 ? (rec.demand_mcm < 0.05 ? (rec.release_cumecs > 1 ? 'Rain and wet soil cover the crops. The canals taper to minimum flow, as real gates would.' : 'Rain and wet soil cover the crops today. The canals can stay closed.') : `All six zones get what they need, with the canals at ${Math.round(used * 100)}% of capacity.`) : `${Math.round(met * 100)}% of crop demand met. ${shortZones.length} zone${shortZones.length === 1 ? '' : 's'} short.`

  return (
    <CursorLight className="mx-auto max-w-[1400px] px-4 pb-16 pt-24 md:px-6">
      {/* Headline */}
      <div className="relative z-40 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="eyebrow flex items-center gap-2"><span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-crop opacity-60" /><span className="relative size-1.5 rounded-full bg-crop" /></span>Ukai Reservoir · Tapi basin · Gujarat</div>
          <h1 className="mt-3 text-[clamp(36px,5.2vw,76px)] font-normal leading-[0.98] tracking-[-0.045em]">
            Release{' '}
            <span className="serif-accent telemetry text-[1.08em]"><RollingNumber value={rnd(rec?.release_cumecs)} duration={1} /> m³/s</span>{' '}
            today.
          </h1>
          <AnimatePresence mode="wait">
            <motion.p key={headline} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="mt-3 text-lg text-mut">{headline}</motion.p>
          </AnimatePresence>
          {d?.is_today && <LiveStrip />}
        </div>
        <div className="flex flex-col items-end gap-2">
          <ReplayPicker />
          <div className="flex items-center gap-3">
            <span className="text-xs text-mut">Crop factor</span>
            <div className="relative flex rounded-full bg-surface p-1 text-xs" role="tablist" aria-label="Crop factor source">
              {([['ndvi', 'Satellite NDVI'], ['calendar', 'Crop calendar']] as const).map(([k, label]) => (
                <button key={k} role="tab" aria-selected={kcMode === k} onClick={() => setKcMode(k)} className={`press relative rounded-full px-3 py-1.5 transition-colors ${kcMode === k ? 'text-fg' : 'text-mut hover:text-fg'}`}>
                  {kcMode === k && <motion.span layoutId="kc-pill" className="absolute inset-0 rounded-full bg-raised shadow-sm" transition={{ type: 'tween', duration: 0.3, ease: [0.22, 1, 0.36, 1] }} />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-dim"><ShieldCheck className="size-3.5" />Advisory only. Operators decide.</span>
        </div>
      </div>

      {/* Bento */}
      <div className="mt-8 grid grid-cols-12 gap-4">
        <Reveal y={20} className="relative col-span-12 h-[520px] overflow-hidden rounded-[28px] bg-[#0c1117] shadow-[0_30px_70px_-30px_rgb(0_0_0/0.45)] ring-1 ring-line lg:col-span-8 lg:h-auto lg:min-h-[520px]">
          <CommandMap mode={mapMode} zoneData={zoneMap} flow={rec?.by_canal_cumecs} hovered={hovered} selected={selected} onHover={setHovered} onSelect={setSelected} recalculating={isFetching} />
          <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-2 md:left-4 md:top-4">
            <div className="glass flex rounded-full p-1 text-xs text-fg" role="tablist" aria-label="Map colours">
              {([['need', 'Water need'], ['supplied', 'Supplied']] as const).map(([k, label]) => (
                <button key={k} role="tab" aria-selected={mapMode === k} onClick={() => setMapMode(k)} className={`press relative rounded-full px-3 py-1.5 transition-colors ${mapMode === k ? 'text-fg' : 'text-mut hover:text-fg'}`}>
                  {mapMode === k && <motion.span layoutId="map-mode" className="absolute inset-0 rounded-full bg-surface" transition={{ type: 'tween', duration: 0.25, ease: [0.22, 1, 0.36, 1] }} />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
            <div className="glass flex items-center gap-2.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] text-fg md:text-xs">
              {mapMode === 'need' ? (
                <>
                  <span className="text-mut">Low</span>
                  <span className="h-2 w-24 rounded-full" style={{ background: `linear-gradient(90deg, rgb(${needColor(0).join(' ')}), rgb(${needColor(6).join(' ')}))` }} />
                  <span className="text-mut">High (6+) · mm/day of irrigation needed</span>
                </>
              ) : (
                <>
                  <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-crop" />≥90%</span>
                  <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-sun" />70–90%</span>
                  <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-alert" />&lt;70% of need supplied</span>
                </>
              )}
              <span className="hidden h-3 w-px bg-line md:block" />
              <span className="hidden text-mut md:inline">Height = demand</span>
            </div>
          </div>
          <AnimatePresence>
            {sel && selected && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="glass absolute bottom-4 right-4 z-10 flex items-center gap-3 rounded-2xl py-2 pl-3.5 pr-2 text-sm text-fg">
                <span className="size-2 rounded-full" style={{ background: metColor(sel.met) }} />
                <span>Zone {selected} · <RollingNumber value={Math.round(sel.met * 100)} />% supplied</span>
                <button onClick={() => setSelected(null)} className="press grid size-7 place-items-center rounded-full hover:bg-surface" aria-label="Clear zone selection"><X className="size-3.5" /></button>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="glass absolute bottom-4 left-4 z-10 hidden rounded-2xl px-3.5 py-2.5 text-xs text-mut md:block">
            {met >= 0.999 && mapMode === 'supplied' ? <>Every zone is fully supplied because the canals have spare capacity. <Link to="/scenarios" className="font-medium text-fg underline underline-offset-2">Stress-test it in Scenarios</Link></> : <>Water flows dam → weir → canals · particle speed follows today’s release · prototype zones</>}
          </div>
        </Reveal>

        <div className="col-span-12 grid gap-4 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
          <Reveal delay={0.1} className="card-primary lift p-6">
            <div className="flex items-center justify-between"><span className="eyebrow flex items-center gap-2"><span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-crop opacity-70" /><span className="relative size-1.5 rounded-full bg-crop" /></span>Canal releases</span><ProvenanceBadge p="model" /></div>
            <div className="mt-5 space-y-4">
              {([['lbc', CANAL_NAME.lbc, 'bg-water'], ['rbc', CANAL_NAME.rbc, 'bg-crop']] as const).map(([k, name, c]) => {
                const v = rec?.by_canal_cumecs[k] ?? 0
                return (
                  <div key={k}>
                    <div className="flex items-baseline justify-between"><span className="text-sm text-mut">{name}</span><span className="text-lg font-semibold"><RollingNumber value={rec ? Math.round(v) : undefined} className="telemetry" /><span className="text-sm font-normal text-dim"> / {Math.round(CAP[k])} m³/s</span></span></div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface">
                      <motion.div className={`h-full rounded-full ${c}`} initial={{ width: 0 }} animate={{ width: `${(v / CAP[k]) * 100}%` }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-6 flex items-center gap-4 rounded-2xl bg-surface p-4">
              <Ring value={met} size={68} stroke={7} color={metColor(met)} delay={0.2}>
                <span className="text-sm font-semibold"><RollingNumber value={rec ? Math.round(met * 100) : undefined} />%</span>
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

          <Reveal delay={0.2} className="card-primary lift flex flex-col p-6">
            <div className="flex items-center justify-between"><span className="eyebrow">Live storage</span><ProvenanceBadge p={res?.provenance === 'verified' ? 'verified' : res?.provenance === 'anchored' ? 'model' : 'simulated'} /></div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-4xl font-semibold"><RollingNumber value={res?.storage_pct} decimals={1} />%</span>
              <span className="text-sm text-mut"><RollingNumber value={rnd(res?.live_mcm)} /> MCM usable</span>
            </div>
            <div className="mt-4 h-24 overflow-hidden rounded-2xl bg-surface"><Tank pct={res?.storage_pct ?? 0} mddlPct={1.5} /></div>
            <div className="mt-3 flex justify-between text-xs text-mut">
              <span className="num">Level {res?.level_m.toFixed(1)} m{res?.observed_on ? ` · ${res.observed_source?.startsWith('CWC') ? 'CWC' : 'India-WRIS'} ${res.observed_on}${res.provenance === 'anchored' ? ' + model' : ''}` : ''}</span>
              {res && (
                <span className={`flex items-center gap-1 ${res.storage_change_7d_pct < 0 ? 'text-sun' : 'text-crop'}`}>
                  {res.storage_change_7d_pct < 0 ? <ArrowDownRight className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}{res.storage_change_7d_pct.toFixed(1)}% in 7 days
                </span>
              )}
            </div>
          </Reveal>
        </div>

        {/* KPI row: switches to the selected zone */}
        {[
          sel
            ? { icon: <Sun className="size-5 text-sun" />, label: `Crop ET · Zone ${selected}`, v: sel.etc_mm, d: 1, unit: 'mm', p: 'model' as const, foot: `Kc ${sel.kc.toFixed(2)} (${sel.kc_source === 'ndvi' ? 'satellite NDVI' : 'crop calendar'}) × reference ET` }
            : { icon: <Sun className="size-5 text-sun" />, label: 'Reference ET today', v: today?.et0_mm ?? undefined, d: 1, unit: 'mm', p: etLive ? ('model' as const) : ('verified' as const), foot: etLive ? 'Open-Meteo, calibrated to our ET0' : 'FAO-56 · NASA POWER' },
          { icon: <CloudRain className="size-5 text-water" />, label: 'Rain, last 30 days', v: rain30, d: 0, unit: 'mm', p: rainProv, foot: rainFoot },
          sel
            ? { icon: <Droplets className="size-5 text-crop" />, label: `Demand · Zone ${selected}`, v: sel.demand_mcm, d: 2, unit: 'MCM', p: 'model' as const, foot: `${sel.allocated_mcm.toFixed(2)} MCM allocated` }
            : { icon: <Droplets className="size-5 text-crop" />, label: 'Crop demand', v: rec?.demand_mcm, d: 1, unit: 'MCM', p: 'model' as const, foot: kcMode === 'ndvi' ? 'satellite Kc × ET, at canal head' : 'calendar Kc × ET, at canal head' },
          sel
            ? { icon: <Gauge className="size-5 text-water" />, label: `Soil water · Zone ${selected}`, v: sel.soil_mm, d: 0, unit: 'mm', p: 'model' as const, foot: 'root-zone bucket, of 120 mm' }
            : { icon: <Gauge className="size-5 text-water" />, label: 'Inflow', v: res?.inflow_cumecs, d: 0, unit: 'm³/s', p: 'model' as const, foot: 'calibrated rain-runoff model' },
        ].map((k, i) => (
          <Reveal key={i} delay={0.1 + i * 0.06} className="card lift col-span-6 p-5 lg:col-span-3">
            <div className="flex items-center justify-between">{k.icon}<ProvenanceBadge p={k.p} /></div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={k.label} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }} className="mt-5 text-sm text-mut">{k.label}</motion.div>
            </AnimatePresence>
            <div className="mt-1 text-[34px] font-semibold leading-none"><RollingNumber value={k.v} decimals={k.d} /><span className="ml-1 text-base font-normal text-mut">{k.unit}</span></div>
            <div className="mt-2 text-xs text-dim">{k.foot}</div>
          </Reveal>
        ))}

        {/* Zones */}
        <Reveal className="card col-span-12 p-5 lg:col-span-5">
          <div className="flex items-center justify-between"><span className="eyebrow">Zones today</span><ProvenanceBadge p="model" /></div>
          <div className="mt-3 space-y-1.5">
            {(d?.zones ?? []).map((z, i) => (
              <button
                key={z.zone_id}
                onPointerEnter={() => setHovered(z.zone_id)}
                onPointerLeave={() => setHovered(null)}
                onClick={() => setSelected(selected === z.zone_id ? null : z.zone_id)}
                className={`press grid w-full grid-cols-[52px_1fr_64px] items-center gap-3 rounded-xl px-2 py-1 text-left transition-[opacity,background-color] duration-300 ${focus && focus !== z.zone_id ? 'opacity-45' : 'opacity-100'} ${selected === z.zone_id ? 'bg-raised shadow-sm' : 'hover:bg-raised/60'}`}
              >
                <div className="text-sm"><span className="font-semibold">{z.zone_id}</span> <span className="text-xs text-dim">{z.canal.toUpperCase()}</span></div>
                <div className="relative h-7 overflow-hidden rounded-lg bg-raised">
                  <motion.div className="absolute inset-y-0 left-0 rounded-lg opacity-25" style={{ background: metColor(z.met) }} initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 0.8, delay: i * 0.05 }} />
                  <motion.div className="absolute inset-y-0 left-0 rounded-lg" style={{ background: metColor(z.met) }} initial={{ width: 0 }} animate={{ width: `${z.met * 100}%` }} transition={{ duration: 1.1, delay: 0.2 + i * 0.05, ease: [0.16, 1, 0.3, 1] }} />
                  <span className="num absolute inset-y-0 left-2.5 flex items-center text-xs font-medium text-white mix-blend-luminosity">{z.allocated_mcm.toFixed(2)} / {z.demand_mcm.toFixed(2)} MCM</span>
                </div>
                <div className="text-right text-sm font-semibold" style={{ color: metColor(z.met) }}><RollingNumber value={Math.round(z.met * 100)} />%</div>
              </button>
            ))}
          </div>
        </Reveal>

        {/* Weather chart */}
        <Reveal delay={0.1} className="card col-span-12 p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3"><span className="eyebrow">Last 150 days</span><ProvenanceBadge p={chartHasLive ? 'model' : 'verified'} /></div>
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
    </CursorLight>
  )
}
