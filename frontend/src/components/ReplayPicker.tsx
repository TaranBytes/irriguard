import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { CalendarDays, ChevronLeft, ChevronRight, History } from 'lucide-react'
import { api } from '@/lib/api'
import { shiftDate, useReplay } from '@/lib/replay'
import { EASE } from '@/lib/device'

const MIN = '2001-01-01'
const FALLBACK_MAX = '2026-06-29'
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const fmt = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const QUICK_BASE = [
  { label: 'Demo day', d: '2023-05-13', note: 'peak demand, left bank at capacity' },
  { label: 'Easy day', d: '2023-04-15', note: 'dry season, canals have room' },
  { label: 'Monsoon', d: '2022-08-10', note: 'canals mostly closed' },
  { label: 'Rabi sowing', d: '2022-11-20', note: 'wheat season starts' },
]

/** Replay date control: step arrows plus a calendar popover. Dots mark days with a real storage reading (India-WRIS or CWC). */
export function ReplayPicker() {
  const { date, setDate } = useReplay()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => ({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) - 1 }))
  const ref = useRef<HTMLDivElement>(null)
  const { data: meta } = useQuery({ queryKey: ['meta-dates'], queryFn: () => api<{ min: string; max: string; today: string | null }>('/meta/dates'), staleTime: 60_000 })
  const MAX = meta?.data.max ?? FALLBACK_MAX
  const TODAY = meta?.data.today ?? null
  const { data: obs } = useQuery({ queryKey: ['obs-dates'], queryFn: () => api<{ date: string; live_storage_mcm: number | null }[]>('/reservoir/observed'), staleTime: Infinity })
  const real = useMemo(() => new Set((obs?.data ?? []).filter((d) => d.live_storage_mcm != null).map((d) => d.date)), [obs])

  useEffect(() => { setView({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) - 1 }) }, [date])
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const QUICK = TODAY ? [{ label: 'Today', d: TODAY, note: 'live weather and 10-day forecast' }, ...QUICK_BASE] : QUICK_BASE
  const go = (n: number) => { const d = shiftDate(date, n); if (d >= MIN && d <= MAX) setDate(d) }
  const pick = (d: string) => { if (d >= MIN && d <= MAX) { setDate(d); setOpen(false) } }
  const move = (k: number) => setView((v) => { const m = v.m + k; return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 } })

  const first = new Date(Date.UTC(view.y, view.m, 1))
  const lead = (first.getUTCDay() + 6) % 7 // Monday first
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const years = Array.from({ length: 2026 - 2001 + 1 }, (_, i) => 2001 + i)

  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-1 rounded-full bg-surface p-1 text-sm">
        {TODAY && date === TODAY ? (
          <span className="hidden items-center gap-1.5 rounded-full bg-crop/12 px-2.5 py-1 text-[11px] font-medium text-crop sm:flex"><span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-crop opacity-70" /><span className="relative size-1.5 rounded-full bg-crop" /></span>Today</span>
        ) : (
          <span className="hidden items-center gap-1.5 rounded-full bg-sim/12 px-2.5 py-1 text-[11px] font-medium text-sim sm:flex"><History className="size-3.5" />Replay</span>
        )}
        <button onClick={() => go(-1)} className="press grid size-8 place-items-center rounded-full text-mut hover:bg-raised hover:text-fg" aria-label="Previous day"><ChevronLeft className="size-4" /></button>
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog" className="press flex items-center gap-2 rounded-full px-3 py-1.5 hover:bg-raised">
          <CalendarDays className="size-4 text-water" />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={date} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} transition={{ duration: 0.18 }} className="num block min-w-[132px] text-left text-[13px]">{fmt(date)}</motion.span>
          </AnimatePresence>
        </button>
        {TODAY && date !== TODAY && <button onClick={() => pick(TODAY)} className="press rounded-full bg-fg px-3 py-1.5 text-[11px] font-medium text-bg hover:opacity-85">Go to today</button>}
        <button onClick={() => go(1)} className="press grid size-8 place-items-center rounded-full text-mut hover:bg-raised hover:text-fg" aria-label="Next day"><ChevronRight className="size-4" /></button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog" aria-label="Choose a replay date"
            initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="absolute right-0 top-[calc(100%+10px)] z-50 w-[min(92vw,620px)] origin-top-right overflow-hidden rounded-[28px] border border-line bg-raised shadow-[0_30px_80px_-20px_rgb(17_18_20/0.35)]"
          >
            <div className="grid sm:grid-cols-[1fr_190px]">
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <button onClick={() => move(-1)} className="press grid size-9 place-items-center rounded-full hover:bg-surface" aria-label="Previous month"><ChevronLeft className="size-4" /></button>
                  <div className="flex items-center gap-2">
                    <select aria-label="Month" value={view.m} onChange={(e) => setView({ ...view, m: Number(e.target.value) })} className="rounded-full bg-surface px-3 py-1.5 text-sm font-medium outline-none">{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>
                    <select aria-label="Year" value={view.y} onChange={(e) => setView({ ...view, y: Number(e.target.value) })} className="rounded-full bg-surface px-3 py-1.5 text-sm font-medium outline-none">{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
                  </div>
                  <button onClick={() => move(1)} className="press grid size-9 place-items-center rounded-full hover:bg-surface" aria-label="Next month"><ChevronRight className="size-4" /></button>
                </div>
                <div className="mt-4 grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wide text-dim">{['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <div key={d} className="py-1">{d}</div>)}</div>
                <motion.div key={`${view.y}-${view.m}`} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18 }} className="grid grid-cols-7 gap-1">
                  {cells.map((d, i) => {
                    if (!d) return <div key={`e${i}`} />
                    const ds = iso(view.y, view.m, d)
                    const disabled = ds < MIN || ds > MAX
                    const sel = ds === date
                    return (
                      <button key={ds} disabled={disabled} onClick={() => pick(ds)} aria-label={ds} aria-pressed={sel}
                        className={`press relative grid aspect-square place-items-center rounded-xl text-sm transition-colors ${sel ? 'bg-water font-semibold text-white' : disabled ? 'text-dim/40' : 'hover:bg-surface'}`}>
                        {d}
                        {real.has(ds) && <span className={`absolute bottom-1 size-1 rounded-full ${sel ? 'bg-white' : 'bg-crop'}`} />}
                      </button>
                    )
                  })}
                </motion.div>
                <div className="mt-3 flex items-center gap-2 text-[11px] text-mut"><span className="size-1.5 rounded-full bg-crop" />Real Ukai storage reading that day (India-WRIS or CWC)</div>
              </div>
              <div className="border-t border-line bg-surface/60 p-4 sm:border-l sm:border-t-0">
                <div className="eyebrow">Jump to</div>
                <div className="mt-3 flex flex-col gap-1.5">
                  {QUICK.map((q) => (
                    <button key={q.d} onClick={() => pick(q.d)} className={`press rounded-2xl px-3 py-2 text-left transition-colors ${date === q.d ? 'bg-raised shadow-sm' : 'hover:bg-raised'}`}>
                      <div className="text-sm font-medium">{q.label}</div>
                      <div className="text-[11px] text-mut">{fmt(q.d).slice(5)} · {q.note}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
