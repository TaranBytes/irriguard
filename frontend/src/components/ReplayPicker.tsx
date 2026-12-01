import { ChevronLeft, ChevronRight, History } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { shiftDate, useReplay } from '@/lib/replay'

const MIN = '2001-01-01'
const MAX = '2026-06-29'
const fmt = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function ReplayPicker() {
  const { date, setDate } = useReplay()
  const go = (n: number) => {
    const d = shiftDate(date, n)
    if (d >= MIN && d <= MAX) setDate(d)
  }
  return (
    <div className="glass flex items-center gap-1 rounded-full p-1 text-sm">
      <span className="flex items-center gap-1.5 rounded-full bg-sim/12 px-2.5 py-1 text-[11px] font-medium text-sim"><History className="size-3.5" />Replay</span>
      <button onClick={() => go(-1)} className="grid size-7 place-items-center rounded-full text-mut transition hover:bg-ink-600 hover:text-fg" aria-label="Previous day"><ChevronLeft className="size-4" /></button>
      <label className="relative cursor-pointer px-1">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={date} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} transition={{ duration: 0.2 }} className="num block min-w-[150px] text-center text-[13px]">
            {fmt(date)}
          </motion.span>
        </AnimatePresence>
        <input type="date" value={date} min={MIN} max={MAX} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0 [color-scheme:dark]" aria-label="Decision date" />
      </label>
      <button onClick={() => go(1)} className="grid size-7 place-items-center rounded-full text-mut transition hover:bg-ink-600 hover:text-fg" aria-label="Next day"><ChevronRight className="size-4" /></button>
    </div>
  )
}
