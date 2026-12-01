import { animate, useInView, useMotionValue, useTransform, motion } from 'motion/react'
import { useEffect, useRef } from 'react'

/** Animated number. First reveal waits for `delay`; later value changes tween immediately. */
export function CountUp({ value, decimals = 0, duration = 1.6, delay = 0 }: { value: number; decimals?: number; duration?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const first = useRef(true)
  const inView = useInView(ref, { once: true })
  const mv = useMotionValue(0)
  const text = useTransform(mv, (v) => v.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }))
  useEffect(() => {
    if (!inView) return
    const c = animate(mv, value, first.current ? { duration, delay, ease: [0.16, 1, 0.3, 1] } : { duration: 0.7, ease: [0.16, 1, 0.3, 1] })
    if (value !== 0) first.current = false
    return () => c.stop()
  }, [inView, value, duration, delay, mv])
  return <motion.span ref={ref}>{text}</motion.span>
}
