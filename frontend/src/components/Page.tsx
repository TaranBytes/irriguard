import { motion } from 'motion/react'
import { EASE } from '@/lib/device'
import { CursorLight } from './Motion'
import type { Provenance } from '@/lib/api'
import { ProvenanceBadge } from './ProvenanceBadge'

export function Page({ children }: { children: React.ReactNode }) {
  return <CursorLight className="mx-auto max-w-[1400px] px-4 pb-24 pt-24 md:px-6">{children}</CursorLight>
}

export function PageHeader({ eyebrow, title, accent, lede, right }: { eyebrow: string; title: string; accent?: string; lede?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="relative z-40 flex flex-wrap items-end justify-between gap-6">
      <div className="max-w-[860px]">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="eyebrow">{eyebrow}</motion.div>
        <h1 className="mt-3 text-[clamp(38px,5.4vw,80px)] font-normal leading-[0.98] tracking-[-0.045em]">
          <span className="block overflow-hidden pb-[0.06em]"><motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.8, delay: 0.05, ease: EASE }}>{title}</motion.span></span>
          {accent && <span className="block overflow-hidden pb-[0.1em]"><motion.span className="serif-accent block text-[1.04em]" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.8, delay: 0.18, ease: EASE }}>{accent}</motion.span></span>}
        </h1>
        {lede && <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.35, ease: EASE }} className="mt-4 max-w-[640px] text-lg leading-relaxed text-mut">{lede}</motion.p>}
      </div>
      {right && <div className="relative z-50">{right}</div>}
    </div>
  )
}

export function ChartCard({ title, p, note, right, className, loading, children }: { title: string; p?: Provenance; note?: React.ReactNode; right?: React.ReactNode; className?: string; loading?: boolean; children: React.ReactNode }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.7, ease: EASE }}
      className={`card lift p-6 ${className ?? ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>{p && <ProvenanceBadge p={p} />}</div>
        {right}
      </div>
      {note && <p className="mt-1 text-sm text-mut">{note}</p>}
      <div className="mt-5">{loading ? <div className="h-[240px] animate-pulse rounded-2xl bg-raised/70" /> : children}</div>
    </motion.section>
  )
}

export function Stat({ label, children, foot }: { label: string; children: React.ReactNode; foot?: string }) {
  return (
    <div>
      <div className="text-xs text-mut">{label}</div>
      <div className="mt-1 text-[30px] font-semibold leading-none tracking-[-0.03em]">{children}</div>
      {foot && <div className="mt-1.5 text-xs text-dim">{foot}</div>}
    </div>
  )
}

export const tooltipStyle = { background: 'var(--raised)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 12, color: 'var(--fg)' }
export const axisTick = { fill: 'var(--dim)', fontSize: 11 }
export const fmtDay = (s: string) => new Date(s + (s.length === 10 ? 'T00:00:00Z' : '')).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
