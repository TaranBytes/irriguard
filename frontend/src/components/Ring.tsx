import { motion } from 'motion/react'

export function Ring({ value, size = 88, stroke = 8, color = 'var(--color-water)', delay = 0.4, children }: { value: number; size?: number; stroke?: number; color?: string; delay?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-ink-600)" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: value }} transition={{ duration: 1.8, delay, ease: [0.16, 1, 0.3, 1] }}
          style={{ filter: `drop-shadow(0 0 6px ${color})` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}
