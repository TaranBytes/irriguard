import { motion } from 'motion/react'

/** Reservoir cross-section: water fills to storagePct with a moving wave surface. MDDL line dashed. */
export function Tank({ pct, mddlPct = 12 }: { pct: number; mddlPct?: number }) {
  return (
    <div className="relative h-36 w-full overflow-hidden rounded-xl border border-line bg-ink-900">
      <motion.div
        className="absolute inset-x-0 bottom-0"
        initial={{ height: '0%' }}
        animate={{ height: `${pct}%` }}
        transition={{ duration: 2.2, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <svg className="absolute -top-3 left-0 h-4 w-[200%] animate-[wave_5s_linear_infinite]" viewBox="0 0 400 16" preserveAspectRatio="none">
          <path d="M0 8 Q25 0 50 8 T100 8 T150 8 T200 8 T250 8 T300 8 T350 8 T400 8 V16 H0Z" fill="#3cc8f0" opacity="0.55" />
        </svg>
        <svg className="absolute -top-2 left-0 h-3 w-[200%] animate-[wave_3.4s_linear_infinite_reverse]" viewBox="0 0 400 16" preserveAspectRatio="none">
          <path d="M0 8 Q25 2 50 8 T100 8 T150 8 T200 8 T250 8 T300 8 T350 8 T400 8 V16 H0Z" fill="#3cc8f0" />
        </svg>
        <div className="h-full w-full bg-gradient-to-b from-water to-water-deep/80" />
      </motion.div>
      <div className="absolute inset-x-0 border-t border-dashed border-sun/80" style={{ bottom: `${mddlPct}%` }}>
        <span className="absolute -top-4 right-2 text-[9px] font-medium tracking-wider text-sun">MDDL</span>
      </div>
      <style>{`@keyframes wave{from{transform:translateX(0)}to{transform:translateX(-50%)}}`}</style>
    </div>
  )
}
