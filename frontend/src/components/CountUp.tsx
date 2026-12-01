import { animate, useInView, useMotionValue, useTransform, motion } from 'motion/react'
import { useEffect, useRef } from 'react'

export function CountUp({ value, decimals = 0, duration = 1.6, delay = 0 }: { value: number; decimals?: number; duration?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const mv = useMotionValue(0)
  const text = useTransform(mv, (v) => v.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }))
  useEffect(() => {
    if (!inView) return
    const c = animate(mv, value, { duration, delay, ease: [0.16, 1, 0.3, 1] })
    return () => c.stop()
  }, [inView, value, duration, delay, mv])
  return <motion.span ref={ref}>{text}</motion.span>
}
