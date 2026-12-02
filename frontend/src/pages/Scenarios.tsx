import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Lock, RotateCcw } from 'lucide-react'
import { decisionQuery, type DecisionParams } from '@/lib/api'
import { useReplay } from '@/lib/replay'
import { Page, PageHeader } from '@/components/Page'
import { RollingNumber, rnd, pct } from '@/components/RollingNumber'
import { SliderField } from '@/components/SliderField'
import { ReplayPicker } from '@/components/ReplayPicker'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { EASE } from '@/lib/device'

type S = { storage: number | null; demand: number; canal: number; inflow: number; hedge: number }
const BASE: S = { storage: null, demand: 1, canal: 1, inflow: 1, hedge: 1.1 }
const PRESETS: { name: string; s: Partial<S>; note: string }[] = [
  { name: 'Dry year', s: { storage: 25, inflow: 0.4 }, note: 'Reservoir at 25 %, inflow 40 % of normal' },
  { name: 'Heatwave', s: { demand: 1.35 }, note: 'Crop demand +35 %' },
  { name: 'Canal repairs', s: { canal: 0.6 }, note: 'Both canals limited to 60 % capacity' },
  { name: 'Save for summer', s: { hedge: 2.5 }, note: 'Operators value carry-over storage highly' },
]
const metColor = (m: number) => (m >= 0.9 ? 'var(--crop)' : m >= 0.7 ? 'var(--sun)' : 'var(--alert)')

function useDebounced<T>(v: T, ms = 250) {
  const [d, setD] = useState(v)
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t) }, [v, ms])
  return d
}

export function Scenarios() {
  const { date } = useReplay()
  const [s, setS] = useState<S>(BASE)
  const [active, setActive] = useState<string | null>(null)
  const ds = useDebounced(s)
  const params: DecisionParams = { date, demand_scale: ds.demand, canal_scale: ds.canal, inflow_scale: ds.inflow, hedge: ds.hedge, ...(ds.storage != null ? { storage_pct: ds.storage } : {}) }
  const { data: base } = useQuery(decisionQuery({ date }))
  const { data: sc, isFetching } = useQuery({ ...decisionQuery(params), placeholderData: keepPreviousData })
  const b = base?.data, r = sc?.data
  const storageVal = s.storage ?? b?.reservoir.storage_pct ?? 50
  const delta = (r?.recommendation.release_cumecs ?? 0) - (b?.recommendation.release_cumecs ?? 0)

  return (
    <Page>
      <PageHeader eyebrow="What-if" title="Change the world," accent="watch the plan respond." lede="Move a slider and the optimiser re-solves the 10-day plan on the spot. Nothing here changes real data." right={<ReplayPicker />} />

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {PRESETS.map((p, i) => (
          <button key={p.name} onClick={() => { setS({ ...BASE, ...p.s }); setActive(p.name) }}
            className={`press group relative overflow-hidden rounded-[28px] p-5 text-left transition-shadow ${['grain-dusk', 'grain-blue', 'grain-night', 'grain-aurora'][i]} ${active === p.name ? 'ring-4 ring-water/40' : ''}`}>
            <div className="text-xs text-white/60">Preset</div>
            <div className="mt-6 text-xl font-medium tracking-tight">{p.name}</div>
            <div className="mt-1 text-[13px] leading-snug text-white/75">{p.note}</div>
            {active === p.name && <motion.span layoutId="preset-dot" className="absolute right-5 top-5 size-2.5 rounded-full bg-white" />}
          </button>
        ))}
        <button onClick={() => { setS(BASE); setActive(null) }} className="press flex flex-col justify-between rounded-[28px] border border-line bg-surface p-5 text-left hover:bg-raised">
          <RotateCcw className="size-5 text-mut" />
          <div><div className="text-xl font-medium tracking-tight">Real conditions</div><div className="mt-1 text-[13px] text-mut">Reset every slider</div></div>
        </button>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[380px_1fr]">
        <div className="card flex flex-col gap-7 p-6">
          <SliderField id="sc-storage" label="Reservoir storage" value={storageVal} min={5} max={100} step={1} fmt={(v) => `${v.toFixed(0)} %`} onChange={(v) => { setS({ ...s, storage: v }); setActive(null) }} />
          <SliderField id="sc-demand" label="Crop demand" value={s.demand} min={0.5} max={1.6} step={0.05} fmt={(v) => `× ${v.toFixed(2)}`} onChange={(v) => { setS({ ...s, demand: v }); setActive(null) }} />
          <SliderField id="sc-canal" label="Canal capacity" value={s.canal} min={0.3} max={1.5} step={0.05} fmt={(v) => `× ${v.toFixed(2)}`} onChange={(v) => { setS({ ...s, canal: v }); setActive(null) }} />
          <SliderField id="sc-inflow" label="Inflow" value={s.inflow} min={0} max={3} step={0.1} fmt={(v) => `× ${v.toFixed(1)}`} onChange={(v) => { setS({ ...s, inflow: v }); setActive(null) }} />
          <SliderField id="sc-hedge" label="Value of carry-over storage" value={s.hedge} min={0} max={4} step={0.1} fmt={(v) => v.toFixed(1)} onChange={(v) => { setS({ ...s, hedge: v }); setActive(null) }} />
          <p className="text-xs leading-relaxed text-dim">Carry-over value: how much 1 MCM kept for later is worth compared with 1 MCM delivered today. Above 1, the plan starts holding water back.</p>
        </div>

        <div className="flex flex-col gap-4">
          <div className="card-primary relative overflow-hidden p-7">
            <AnimatePresence>{isFetching && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute right-5 top-5 flex items-center gap-2 text-xs text-mut"><span className="size-3 animate-spin rounded-full border-[1.5px] border-water border-t-transparent" />Re-solving</motion.div>}</AnimatePresence>
            <div className="flex items-center gap-3"><span className="eyebrow">Recommended release</span><ProvenanceBadge p="model" /></div>
            <div className="mt-3 flex flex-wrap items-end gap-6">
              <div className="text-[clamp(64px,8vw,112px)] font-semibold leading-none tracking-[-0.05em]"><RollingNumber value={rnd(r?.recommendation.release_cumecs)} /><span className="ml-2 text-2xl font-normal text-mut">m³/s</span></div>
              <div className={`mb-3 rounded-full px-3 py-1 text-sm ${delta < -0.5 ? 'bg-sun/10 text-sun' : delta > 0.5 ? 'bg-crop/10 text-crop' : 'bg-surface text-mut'}`}>{delta > 0 ? '+' : ''}{delta.toFixed(0)} vs today’s real conditions</div>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div><div className="text-xs text-mut">Demand met</div><div className="text-2xl font-semibold" style={{ color: metColor(r?.recommendation.demand_met ?? 1) }}><RollingNumber value={pct(r?.recommendation.demand_met)} />%</div></div>
              <div><div className="text-xs text-mut">Left / right bank</div><div className="text-2xl font-semibold"><RollingNumber value={rnd(r?.recommendation.by_canal_cumecs.lbc)} /> / <RollingNumber value={rnd(r?.recommendation.by_canal_cumecs.rbc)} /></div></div>
              <div><div className="text-xs text-mut">Usable storage after 10 days</div><div className="text-2xl font-semibold"><RollingNumber value={rnd(r ? r.plan[r.plan.length - 1]?.storage_end_mcm - r.reservoir.dead_storage_mcm : undefined)} /> <span className="text-sm font-normal text-mut">MCM</span></div></div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <AnimatePresence initial={false}>
                {(r?.recommendation.binding ?? []).map((x) => <motion.span key={x} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="flex items-center gap-1.5 rounded-full bg-sun/10 px-3 py-1 text-xs text-sun"><Lock className="size-3" />{x}</motion.span>)}
              </AnimatePresence>
            </div>
          </div>

          <div className="card p-6">
            <div className="eyebrow">Zones under this scenario</div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(r?.zones ?? []).map((z) => (
                <div key={z.zone_id} className="rounded-2xl bg-raised p-4">
                  <div className="flex items-baseline justify-between"><span className="font-semibold">Zone {z.zone_id}</span><span className="text-sm font-semibold" style={{ color: metColor(z.met) }}><RollingNumber value={Math.round(z.met * 100)} />%</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface"><motion.div className="h-full rounded-full" style={{ background: metColor(z.met) }} animate={{ width: `${z.met * 100}%` }} transition={{ duration: 0.7, ease: EASE }} /></div>
                  <div className="mt-1.5 text-xs text-dim">{z.allocated_mcm.toFixed(2)} of {z.demand_mcm.toFixed(2)} MCM · {z.canal.toUpperCase()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Page>
  )
}
