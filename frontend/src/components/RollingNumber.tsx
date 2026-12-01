import { motion } from 'motion/react'
import { EASE } from '@/lib/device'

/**
 * Odometer-style number: each digit rolls to its new value, so
 * 171 → 174 → 96 reads as the system recalculating, not a jump.
 * Digits are keyed from the right so units and decimals stay put.
 */
export function RollingNumber({ value, decimals = 0, className, duration = 0.8 }: { value: number; decimals?: number; className?: string; duration?: number }) {
  const str = (Number.isFinite(value) ? value : 0).toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  const chars = str.split('')
  return (
    <span className={`num inline-flex overflow-hidden leading-none ${className ?? ''}`} aria-label={str}>
      {chars.map((c, i) => {
        const key = chars.length - i
        if (!/\d/.test(c)) return <span key={`s${key}`} aria-hidden>{c}</span>
        const d = Number(c)
        return (
          <span key={`d${key}`} aria-hidden className="relative inline-block h-[1em] overflow-hidden">
            <span className="invisible">{c}</span>
            <motion.span
              className="absolute inset-x-0 top-0 flex flex-col items-center"
              initial={{ y: '0em' }}
              animate={{ y: `${-d}em` }}
              transition={{ duration, ease: EASE, delay: (chars.length - i) * 0.03 }}
            >
              {Array.from({ length: 10 }, (_, n) => <span key={n} className="block h-[1em] leading-none">{n}</span>)}
            </motion.span>
          </span>
        )
      })}
    </span>
  )
}
