import { useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Bar, CartesianGrid, ComposedChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Area } from 'recharts'
import { Lock } from 'lucide-react'
import { api, decisionQuery, type Evaluation, type Experiments } from '@/lib/api'
import { SeasonVersus, ForecastAblation, EfficiencySensitivity } from '@/components/SeasonVersus'
import { shiftDate, useReplay } from '@/lib/replay'
import { Page, PageHeader, ChartCard, tooltipStyle, axisTick, fmtDay } from '@/components/Page'
import { RollingNumber, rnd } from '@/components/RollingNumber'
import { ReplayPicker } from '@/components/ReplayPicker'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { EASE } from '@/lib/device'
import { RevealGroup, RevealItem } from '@/components/Motion'
import { CAP, CANAL_NAME } from '@/lib/canals'

export function Release() {
  const { date } = useReplay()
  const { data: dec } = useQuery({ ...decisionQuery({ date }), placeholderData: keepPreviousData })
  const [season, setSeason] = useState<string>('2022')
  const { data: ex } = useQuery({ queryKey: ['eval-exp'], queryFn: () => api<Experiments>('/evaluation/experiments') })
  const seasons = ex?.data.seasons
  const meta = seasons?.[season]
  const win = meta ? { a: meta.start, b: meta.end } : { a: '2022-10-15', b: '2023-06-15' }
  const [base, setBase] = useState<'rotation' | 'planned' | 'full'>('rotation')
  const { data: ev } = useQuery({ queryKey: ['eval', season, base], queryFn: () => api<Evaluation>(`/evaluation?start=${win.a}&end=${win.b}&baseline=${base}`), enabled: !!meta, placeholderData: keepPreviousData })

  const plan = (dec?.data.plan ?? []).map((p) => ({ day: fmtDay(shiftDate(date, p.day)).slice(0, 6), lbc: p.release_cumecs.lbc, rbc: p.release_cumecs.rbc, storage: p.storage_end_mcm - (dec?.data.reservoir.dead_storage_mcm ?? 684), demand: Object.values(p.zones ?? {}).reduce((s, z) => s + z.demand_mcm, 0) / 0.0864 }))
  const e = ev?.data
  const series = useMemo(() => {
    if (!e) return []
    const byDate = new Map<string, Record<string, number>>()
    let ci = 0, cf = 0
    e.daily.forEach((r) => {
      const row = byDate.get(r.date) ?? { }
      if (r.policy === 'irriguard') { ci += r.released_mcm; row.cumI = ci; row.relI = r.release_cumecs; row.stI = r.storage_mcm; row.demand = r.demand_mcm / 0.0864 }
      else { cf += r.released_mcm; row.cumF = cf; row.relF = r.release_cumecs; row.stF = r.storage_mcm }
      byDate.set(r.date, row)
    })
    return [...byDate.entries()].map(([date, v]) => ({ date, ...v }))
  }, [e])
  const I = e?.summary.irriguard, F = e?.summary.fixed
  const saved = I && F ? (1 - I.released_mcm / F.released_mcm) * 100 : 0

  return (
    <Page>
      <PageHeader eyebrow="Release plan" title="Ten days ahead," accent="re-planned every morning." lede="The optimiser plans both canals for the next 10 days and only day 1 goes to the operator. Below it, a full season replayed against a fixed schedule." right={<ReplayPicker />} />

      <div className="mt-10 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <ChartCard title="The 10-day plan" p="model" loading={!plan.length} note="Canal releases (bars) against forecast demand (line). Right axis: usable storage at the end of each day.">
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={plan} margin={{ left: 0, right: 0, top: 8 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="day" tick={axisTick} axisLine={false} tickLine={false} />
                <YAxis yAxisId="q" tick={axisTick} axisLine={false} tickLine={false} width={36} />
                <YAxis yAxisId="s" orientation="right" tick={axisTick} axisLine={false} tickLine={false} width={44} domain={['auto', 'auto']} tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [n === 'storage' ? `${Math.round(Number(v)).toLocaleString('en-IN')} MCM` : `${Number(v).toFixed(0)} m³/s`, ({ lbc: 'Left bank', rbc: 'Right bank', demand: 'Demand', storage: 'Storage' } as Record<string, string>)[String(n)]]} />
                <Bar yAxisId="q" dataKey="rbc" stackId="r" fill="var(--crop)" radius={[0, 0, 4, 4]} animationDuration={900} />
                <Bar yAxisId="q" dataKey="lbc" stackId="r" fill="var(--water)" radius={[6, 6, 0, 0]} animationDuration={900} />
                <Line yAxisId="q" dataKey="demand" stroke="var(--fg)" strokeDasharray="4 4" dot={false} strokeWidth={1.5} animationDuration={1200} />
                <Line yAxisId="s" dataKey="storage" stroke="var(--sun)" strokeWidth={2} dot={{ r: 3, fill: 'var(--sun)', strokeWidth: 0 }} animationDuration={1400} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-5 text-xs text-mut"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-water" />Left bank</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-crop" />Right bank</span><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-fg" />Demand</span><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-sun" />Storage</span></div>
        </ChartCard>

        <div className="card-primary flex flex-col gap-5 p-6">
          <div className="flex items-center justify-between"><span className="eyebrow">Day 1 · {fmtDay(date)}</span><ProvenanceBadge p="model" /></div>
          <div className="text-[64px] font-semibold leading-none tracking-[-0.05em]"><RollingNumber value={rnd(dec?.data.recommendation.release_cumecs)} /><span className="ml-2 text-xl font-normal text-mut">m³/s</span></div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-surface p-3"><div className="text-xs text-mut">{CANAL_NAME.lbc}</div><b className="text-lg"><RollingNumber value={rnd(dec?.data.recommendation.by_canal_cumecs.lbc)} /></b> / {Math.round(CAP.lbc)}</div>
            <div className="rounded-xl bg-surface p-3"><div className="text-xs text-mut">{CANAL_NAME.rbc}</div><b className="text-lg"><RollingNumber value={rnd(dec?.data.recommendation.by_canal_cumecs.rbc)} /></b> / {Math.round(CAP.rbc)}</div>
          </div>
          <div>
            <div className="text-xs text-mut">Why this number</div>
            <ul className="mt-2 space-y-1.5 text-sm">
              <li>Forecast ET from the trained ARIMA model, crop factor from NDVI.</li>
              <li>Storage {dec?.data.reservoir.storage_pct.toFixed(0)}% ({dec?.data.reservoir.provenance}), reserve target {Math.round(dec?.data.reservoir.reserve_target_mcm ?? 0).toLocaleString('en-IN')} MCM.</li>
              {dec?.data.operations?.enabled && <li>Operating rules (assumed): {dec.data.operations.in_season ? `canals stay charged at ${Math.round(dec.data.operations.min_flow_cumecs.lbc)} / ${Math.round(dec.data.operations.min_flow_cumecs.rbc)} m³/s or more; ` : ''}gates move at most {Math.round(dec.data.operations.ramp_cumecs_per_day.lbc)} / {Math.round(dec.data.operations.ramp_cumecs_per_day.rbc)} m³/s a day (left / right).</li>}
            </ul>
            <AnimatePresence initial={false}>
              {(dec?.data.recommendation.binding ?? []).map((b) => (
                <motion.div key={b} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-2 flex items-center gap-2 rounded-xl bg-sun/10 px-3 py-2 text-xs text-sun"><Lock className="size-3.5" />{b}</motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>


      {/* Weather outlook */}
      <ChartCard className="mt-4" title="Weather outlook, next 10 days" p={dec?.data.is_today ? 'model' : 'model'} loading={!dec?.data.forecast?.length}
        note={dec?.data.is_today ? 'Live forecast from Open-Meteo: rain (bars) and crop reference ET (line). Dry, hot days raise the release; rain lowers it before it falls.' : `Replay day: ${dec?.data.forecast_source ?? ''}. Real weather forecasts are used on Today.`}>
        <div className="h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={dec?.data.forecast ?? []} margin={{ left: 0, right: 8, top: 4 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} tickFormatter={(d) => fmtDay(String(d)).slice(0, 6)} />
              <YAxis yAxisId="r" tick={axisTick} axisLine={false} tickLine={false} width={30} />
              <YAxis yAxisId="e" orientation="right" tick={axisTick} axisLine={false} tickLine={false} width={26} domain={[0, 10]} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => fmtDay(String(d))} formatter={(v, n) => [`${Number(v).toFixed(1)} mm`, n === 'rain_mm' ? 'Rain' : 'Reference ET']} />
              <Bar yAxisId="r" dataKey="rain_mm" fill="var(--water)" radius={[4, 4, 0, 0]} animationDuration={900} />
              <Line yAxisId="e" dataKey="et0_mm" stroke="var(--sun)" strokeWidth={2.2} dot={{ r: 3, fill: 'var(--sun)', strokeWidth: 0 }} animationDuration={1200} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-3 flex flex-wrap gap-5 text-xs text-mut"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-water" />Rain, mm</span><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-sun" />Reference ET, mm/day</span><span>Source: {dec?.data.forecast_source}</span></div>
      </ChartCard>

      {/* How the plan is made */}
      <RevealGroup className="mt-4 grid gap-3 md:grid-cols-3">
        {[
          { t: 'Forecast', d: 'A trained model predicts heat and dryness for 10 days; satellites say how green each zone is.', c: 'grain-dusk' },
          { t: 'Optimise', d: 'A linear programme shares water across 6 zones and 10 days within canal limits and a summer reserve.', c: 'grain-night' },
          { t: 'Advise', d: 'Only day 1 goes to the operator, with the reasons. Tomorrow the plan is solved again.', c: 'grain-dusk' },
        ].map((x, i) => (
          <RevealItem key={x.t} className={`${x.c} panel-xl min-h-[220px] p-8`}>
            <div className="text-sm text-white/60">0{i + 1}</div>
            <h3 className="mt-10 text-3xl font-medium tracking-tight">{x.t}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-white/75">{x.d}</p>
          </RevealItem>
        ))}
      </RevealGroup>

      {/* Season replay */}
      <motion.section initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.8, ease: EASE }} className="grain-blue panel-xl mt-16 p-8 md:p-14">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="text-sm text-white/75">Season replay · {fmtDay(win.a)} → {fmtDay(win.b)}</div><div className="flex flex-wrap rounded-full bg-white/15 p-1 text-xs" role="tablist" aria-label="Season">{Object.entries(seasons ?? {}).map(([k, v]) => (<button key={k} role="tab" aria-selected={season === k} onClick={() => setSeason(k)} className={`press relative rounded-full px-3 py-1.5 ${season === k ? 'text-[#111]' : 'text-white/80'}`}>{season === k && <motion.span layoutId="season-pill" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'tween', duration: 0.25 }} />}<span className="relative">{v.label}</span></button>))}</div></div>
        <h2 className="mt-4 max-w-[980px] text-[clamp(36px,5.2vw,80px)] font-medium leading-[0.98] tracking-[-0.045em]">
          {F?.first_day_at_dead_storage
            ? <>The fixed schedule runs the dam dry on {fmtDay(F.first_day_at_dead_storage).replace(/ \d{4}$/, "")}. Irriguard {I?.first_day_at_dead_storage ? <>lasts until {fmtDay(I.first_day_at_dead_storage).replace(/ \d{4}$/, "")}.</> : 'never does.'}</>
            : base !== 'full'
              ? <><RollingNumber value={I && F ? Math.round(I.demand_met_pct - F.demand_met_pct) : undefined} /> points more crop demand met than a {base === 'rotation' ? 'canal rotation' : 'planned fixed schedule'}, with less water.</>
              : <><RollingNumber value={I && F ? Math.round(saved) : undefined} />% less water released than a full-allocation schedule.</>}
        </h2>
        {meta && <p className="mt-5 max-w-[760px] text-white/90">{meta.why}</p>}
        <p className="mt-2 max-w-[760px] text-white/70">Both start from the real Ukai storage on {fmtDay(win.a)} and face the same weather and crop demand. {base === 'rotation'
          ? <>The rotation runs both canals at full design capacity for 13 days, then closes them for 8 (a 21-day cycle, like rabi rotations in Maharashtra), the on/off way Indian canals are commonly run. Its season volume is close to an average year's crop demand.</>
          : base === 'planned'
          ? <>The planned schedule fixes one steady flow at the start of the season (62 % of design capacity), sized so the season's volume equals an average year's crop demand (2009–21). Like rotational canal rosters, it supplies by plan, not by daily need.</>
          : <>The full-allocation schedule runs every canal at its design capacity all season, the most water the canals can carry. It is an upper bound, so the saving against it is the largest possible.</>} All baselines are synthetic, not department records, and crop demand is modelled. Fields hold up to 60 mm of irrigation water for later days (FAO-56), for both sides.</p>
        <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white/75"><span>Compare with</span><div className="flex rounded-full bg-white/15 p-1" role="tablist" aria-label="Baseline">{([['rotation', 'Canal rotation'], ['planned', 'Planned steady flow'], ['full', 'Full design allocation']] as const).map(([k, l]) => (<button key={k} role="tab" aria-selected={base === k} onClick={() => setBase(k)} className={`press relative rounded-full px-3 py-1.5 ${base === k ? 'text-[#111]' : 'text-white/80'}`}>{base === k && <motion.span layoutId="base-pill" className="absolute inset-0 rounded-full bg-white" transition={{ type: 'tween', duration: 0.25 }} />}<span className="relative">{l}</span></button>))}</div></div>
      </motion.section>

      {I && F && <SeasonVersus I={I} F={F} daily={e?.daily ?? []} baseName={base === 'rotation' ? 'Canal rotation' : base === 'planned' ? 'Planned steady flow' : 'Full allocation'} />}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Cumulative water released" p="model" loading={!series.length}>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ left: 0, right: 8, top: 4 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} minTickGap={60} tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { month: 'short' })} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => fmtDay(String(d))} formatter={(v, n) => [`${Math.round(Number(v)).toLocaleString('en-IN')} MCM`, n === 'cumI' ? 'Irriguard' : 'Fixed schedule']} />
                <Line dataKey="cumF" stroke="var(--dim)" strokeWidth={2} strokeDasharray="5 4" dot={false} animationDuration={1800} />
                <Line dataKey="cumI" stroke="var(--water)" strokeWidth={2.5} dot={false} animationDuration={2200} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <ChartCard title="Daily release vs need" p="model" loading={!series.length} note="Irriguard follows the crops; the fixed schedule does not.">
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series} margin={{ left: 0, right: 8, top: 4 }}>
                <defs><linearGradient id="need" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--crop)" stopOpacity={0.3} /><stop offset="1" stopColor="var(--crop)" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} minTickGap={60} tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { month: 'short' })} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} width={36} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => fmtDay(String(d))} formatter={(v, n) => [`${Math.round(Number(v))} m³/s`, ({ demand: 'Crop need', relI: 'Irriguard', relF: 'Fixed schedule' } as Record<string, string>)[String(n)]]} />
                <Area dataKey="demand" stroke="none" fill="url(#need)" animationDuration={1200} />
                <Line dataKey="relF" stroke="var(--dim)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} animationDuration={1500} />
                <Line dataKey="relI" stroke="var(--water)" strokeWidth={1.8} dot={false} animationDuration={1800} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {ex && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <ForecastAblation rows={ex.data.ablation[season === '2018' ? '2018' : '2022']} label={ex.data.seasons[season === '2018' ? '2018' : '2022'].label} />
          <EfficiencySensitivity rows={ex.data.efficiency[season === '2018' ? '2018' : '2022']} label={ex.data.seasons[season === '2018' ? '2018' : '2022'].label} />
        </div>
      )}
    </Page>
  )
}
