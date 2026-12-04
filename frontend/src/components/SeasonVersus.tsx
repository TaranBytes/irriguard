import { motion } from 'motion/react'
import { Check, X } from 'lucide-react'
import type { EvalRow, EvalSummary, ExpSummary } from '@/lib/api'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { fmtDay } from '@/components/Page'
import { EASE } from '@/lib/device'

type Row = { label: string; i: number | null; f: number | null; unit: string; better: 'low' | 'high'; d?: number; fmt?: (v: number | null) => string; hint?: string }

const n = (v: number | null | undefined, d = 0) => (v == null ? '–' : v.toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d }))

function winner(r: Row): 'i' | 'f' | 'tie' {
  if (r.i == null || r.f == null) return 'tie'
  const a = Number(r.i.toFixed(r.d ?? 0)), b = Number(r.f.toFixed(r.d ?? 0))
  if (a === b) return 'tie'
  return (r.better === 'low' ? a < b : a > b) ? 'i' : 'f'
}

function Cell({ v, unit, win, tie, d, fmt }: { v: number | null; unit: string; win: boolean; tie: boolean; d?: number; fmt?: (v: number | null) => string }) {
  return (
    <td className="px-4 py-3.5 text-right align-middle">
      <span className="inline-flex items-center justify-end gap-2.5">
        <span className={`num text-[17px] tracking-tight ${win ? 'font-semibold text-fg' : 'text-mut'}`}>{fmt ? fmt(v) : n(v, d)}{!fmt && <span className="ml-1 text-xs font-normal text-mut">{unit}</span>}</span>
        {tie ? <span className="h-5 w-5" /> : win
          ? <span className="grid h-5 w-5 place-items-center rounded-full bg-crop text-white" title="Better"><Check size={12} strokeWidth={3} /></span>
          : <span className="grid h-5 w-5 place-items-center rounded-full bg-alert/15 text-alert" title="Worse"><X size={11} strokeWidth={3} /></span>}
      </span>
    </td>
  )
}

/** Runs of consecutive days below 70 % for one policy. */
function shortRuns(daily: EvalRow[], policy: 'irriguard' | 'fixed') {
  const bad = daily.filter((r) => r.policy === policy).map((r) => r.min_zone_met < 0.7)
  let runs = 0, single = 0, len = 0
  bad.forEach((b, k) => {
    if (b) len += 1
    if (len && (!b || k === bad.length - 1)) { runs += 1; if (len === 1) single += 1; len = 0 }
  })
  return { runs, single }
}

export function SeasonVersus({ I, F, daily, baseName = 'Fixed schedule' }: { I: EvalSummary; F: EvalSummary; daily: EvalRow[]; baseName?: string }) {
  const deadLabel = (v: number | null) => (v == null ? 'never' : `${n(v)} days`)
  const rows: Row[] = [
    { label: 'Water released', i: I.released_mcm, f: F.released_mcm, unit: 'MCM', better: 'low' },
    { label: 'Crop demand met', i: I.demand_met_pct, f: F.demand_met_pct, unit: '%', better: 'high', d: 1 },
    { label: 'Released water used by crops', i: I.water_productivity_pct, f: F.water_productivity_pct, unit: '%', better: 'high' },
    { label: 'Usable water left on 15 Jun', i: I.end_live_mcm, f: F.end_live_mcm, unit: 'MCM', better: 'high' },
    { label: 'Water wasted (released, not used by crops)', i: I.excess_mcm, f: F.excess_mcm, unit: 'MCM', better: 'low' },
    { label: 'Days with any zone below 70 %', i: I.days_any_zone_below_70pct, f: F.days_any_zone_below_70pct, unit: 'days', better: 'low' },
  ]
  if (I.hit_dead_storage || F.hit_dead_storage) rows.push({ label: 'Days the dam sat at dead storage (canals dry)', i: I.days_at_dead_storage ?? 0, f: F.days_at_dead_storage ?? 0, unit: '', better: 'low', fmt: (v) => (v ? deadLabel(v) : 'never') })

  const saved = (1 - I.released_mcm / F.released_mcm) * 100
  const gap = F.demand_met_pct - I.demand_met_pct
  const runs = shortRuns(daily, 'irriguard')
  const dry = !!F.hit_dead_storage

  return (
    <motion.section initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.7, ease: EASE }} className="card mt-8 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-6">
        <div className="flex items-center gap-3"><h2 className="text-[15px] font-semibold tracking-tight">Head to head, same season, same weather</h2><ProvenanceBadge p="model" /></div>
        <div className="flex items-center gap-4 text-xs text-mut"><span className="inline-flex items-center gap-1.5"><span className="grid h-4 w-4 place-items-center rounded-full bg-crop text-white"><Check size={10} strokeWidth={3} /></span>better</span><span className="inline-flex items-center gap-1.5"><span className="grid h-4 w-4 place-items-center rounded-full bg-alert/15 text-alert"><X size={9} strokeWidth={3} /></span>worse</span></div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-mut">
              <th className="px-6 py-2.5 text-left font-normal">Over the season</th>
              <th className="px-4 py-2.5 text-right font-medium text-water">Irriguard</th>
              <th className="px-4 py-2.5 text-right font-normal">{baseName} <span className="text-dim">(synthetic)</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, k) => {
              const w = winner(r)
              return (
                <motion.tr key={r.label} initial={{ opacity: 0, x: -8 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.05 * k, duration: 0.4, ease: EASE }}
                  className={`border-b border-line last:border-0 ${w === 'f' ? 'bg-alert/[0.04]' : ''}`}>
                  <td className="px-6 py-3.5 text-fg">{r.label}</td>
                  <Cell v={r.i} unit={r.unit} d={r.d} fmt={r.fmt} win={w === 'i'} tie={w === 'tie'} />
                  <Cell v={r.f} unit={r.unit} d={r.d} fmt={r.fmt} win={w === 'f'} tie={w === 'tie'} />
                </motion.tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 border-t border-line bg-raised/50 px-6 py-5 md:grid-cols-2">
        <div>
          <div className="text-xs font-medium uppercase tracking-[0.12em] text-mut">The trade-off</div>
          <p className="mt-1.5 text-[15px] leading-relaxed">
            {gap > 0.05
              ? <>Irriguard gives up <b>{n(gap, 1)} points</b> of demand met to release <b>{n(saved)}% less water</b> ({n(F.released_mcm - I.released_mcm)} MCM), and keeps <b>{n(I.end_live_mcm - F.end_live_mcm)} MCM</b> more for the summer and the next monsoon's delay.</>
              : <>Irriguard meets <b>more</b> of the crop demand ({n(I.demand_met_pct, 1)}% vs {n(F.demand_met_pct, 1)}%) while releasing <b>{n(saved)}% less water</b>.{dry && ' In a dry year, spreading the water out matters more than releasing it early.'}</>}
          </p>
        </div>
        <div>
          <div className="text-xs font-medium uppercase tracking-[0.12em] text-mut">Where Irriguard is weaker</div>
          <p className="mt-1.5 text-[15px] leading-relaxed">
            {dry
              ? <>Both policies leave zones short for many days because the reservoir runs out: the fixed schedule from {F.first_day_at_dead_storage ? fmtDay(F.first_day_at_dead_storage) : '–'}, Irriguard from {I.first_day_at_dead_storage ? fmtDay(I.first_day_at_dead_storage) : 'never'}.</>
              : I.days_any_zone_below_70pct === 0
              ? <>No zone falls below 70 %, but partly because fields hold water between days. Each plan uses yesterday's measured demand for day 1, so a sudden jump in demand is met a day late; with no water held in the soil, a zone would be short on about two weeks of the season.</>
              : I.days_any_zone_below_70pct <= F.days_any_zone_below_70pct
              ? <>A zone still drops below 70 % on <b>{I.days_any_zone_below_70pct} days</b>, against {F.days_any_zone_below_70pct} for the fixed schedule. The plan uses yesterday's measured demand for day 1, so a sudden jump in demand lags a day; {runs.single} of {runs.runs} shortfalls last a single day.</>
              : <>A zone drops below 70 % on <b>{I.days_any_zone_below_70pct} days</b> (fixed schedule: {F.days_any_zone_below_70pct}). The plan uses yesterday's measured demand for day 1, so when demand jumps (rain stops, a crop stage starts) it lags for a day; {runs.single} of {runs.runs} shortfalls last a single day before the next plan catches up. The fixed schedule hides this by over-releasing.</>}
          </p>
        </div>
      </div>
    </motion.section>
  )
}

function MiniTable({ head, rows }: { head: string[]; rows: (string | React.ReactNode)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-sm">
        <thead><tr className="border-b border-line text-xs text-mut">{head.map((h, k) => <th key={h} className={`py-2 font-normal ${k ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, k) => <tr key={k} className="border-b border-line last:border-0">{r.map((c, j) => <td key={j} className={`py-2.5 ${j ? 'num text-right' : ''}`}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export function ForecastAblation({ rows, label }: { rows: { mode: string; name: string; irriguard: ExpSummary }[]; label: string }) {
  if (!rows?.length) return null
  const base = rows.find((r) => r.mode === 'model')!.irriguard
  const spread = Math.max(...rows.map((r) => r.irriguard.released_mcm)) - Math.min(...rows.map((r) => r.irriguard.released_mcm))
  return (
    <motion.section initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.7, ease: EASE }} className="card p-6">
      <div className="flex items-center gap-3"><h2 className="text-[15px] font-semibold tracking-tight">What does the weather forecast add?</h2><ProvenanceBadge p="model" /></div>
      <p className="mt-1 text-sm text-mut">Irriguard replayed for {label} with three different 10-day forecasts. "Perfect" uses the weather that actually happened, an upper bound no forecast can reach.</p>
      <div className="mt-4">
        <MiniTable head={['Forecast used', 'Released', 'Demand met', 'Days < 70 %']} rows={rows.map((r) => [
          <span className={r.mode === 'model' ? 'font-medium text-water' : ''}>{r.name}</span>,
          `${n(r.irriguard.released_mcm)} MCM`, `${n(r.irriguard.demand_met_pct, 1)}%`, n(r.irriguard.days_any_zone_below_70pct),
        ])} />
      </div>
      <p className="mt-4 text-sm leading-relaxed">
        Honest result: the forecast changes the season by only {n(spread)} MCM ({n(spread / base.released_mcm * 100, 1)}%). October to June is almost rainless here, so the saving comes from following crop demand every day and re-planning, not from predicting weather. The forecast matters on the few days rain is coming (see Today mode).
      </p>
    </motion.section>
  )
}

export function EfficiencySensitivity({ rows, label }: { rows: { efficiency: number; irriguard: ExpSummary; fixed: ExpSummary; saving_pct: number }[]; label: string }) {
  if (!rows?.length) return null
  const minSave = Math.min(...rows.map((r) => r.saving_pct))
  return (
    <motion.section initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.7, ease: EASE }} className="card p-6">
      <div className="flex items-center gap-3"><h2 className="text-[15px] font-semibold tracking-tight">What if canal efficiency is different?</h2><ProvenanceBadge p="model" /></div>
      <p className="mt-1 text-sm text-mut">Efficiency is the share of canal water that reaches the crop roots. We assume 0.45 (literature range 0.40–0.57). {label}, both policies.</p>
      <div className="mt-4">
        <MiniTable head={['Efficiency', 'Water saved', 'Demand met, Irriguard', 'Demand met, fixed']} rows={rows.map((r) => [
          <span className={r.efficiency === 0.45 ? 'font-medium text-water' : ''}>{r.efficiency.toFixed(2)}{r.efficiency === 0.45 ? ' (used)' : ''}</span>,
          <span className="font-medium text-crop">{n(r.saving_pct)}%</span>, `${n(r.irriguard.demand_met_pct, 1)}%`, `${n(r.fixed.demand_met_pct, 1)}%`,
        ])} />
      </div>
      <p className="mt-4 text-sm leading-relaxed">The saving stays positive across the whole range (at least {n(minSave)}%). Lower efficiency means crops need more water at the canal head, so the fixed schedule's over-release matters less and the saving shrinks.</p>
    </motion.section>
  )
}
