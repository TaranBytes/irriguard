import { useEffect, useRef, useState } from 'react'
import { motion, useInView, type HTMLMotionProps, type Variants } from 'motion/react'
import { EASE, isFinePointer, prefersReducedMotion } from '@/lib/device'

/** Group reveal: children with <RevealItem> rise in with a stagger. */
export const groupVariants: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } }
export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
}
export function RevealGroup({ children, ...rest }: HTMLMotionProps<'div'>) {
  return (
    <motion.div variants={groupVariants} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-80px' }} {...rest}>
      {children}
    </motion.div>
  )
}
export function RevealItem({ children, ...rest }: HTMLMotionProps<'div'>) {
  return <motion.div variants={itemVariants} {...rest}>{children}</motion.div>
}

/** Card that tilts up to `max` degrees toward the cursor and lifts on hover (desktop only). */
export function Tilt({ max = 2.5, lift = 3, className, children }: { max?: number; lift?: number; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [t, setT] = useState({ rx: 0, ry: 0, h: false })
  const enabled = isFinePointer() && !prefersReducedMotion()
  return (
    <motion.div
      ref={ref}
      className={className}
      style={{ transformPerspective: 900 }}
      animate={{ rotateX: t.rx, rotateY: t.ry, y: t.h ? -lift : 0 }}
      transition={{ type: 'tween', duration: 0.35, ease: EASE }}
      onPointerMove={(e) => {
        if (!enabled || !ref.current) return
        const r = ref.current.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width - 0.5
        const y = (e.clientY - r.top) / r.height - 0.5
        setT({ rx: -y * max * 2, ry: x * max * 2, h: true })
      }}
      onPointerLeave={() => setT({ rx: 0, ry: 0, h: false })}
    >
      {children}
    </motion.div>
  )
}

/** A very soft radial light that follows the cursor inside the wrapped section (desktop only). */
export function CursorLight({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !isFinePointer() || prefersReducedMotion()) return
    let raf = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        el.style.setProperty('--mx', `${e.clientX - r.left}px`)
        el.style.setProperty('--my', `${e.clientY - r.top}px`)
        el.style.setProperty('--ml', '1')
      })
    }
    const leave = () => el.style.setProperty('--ml', '0')
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf) }
  }, [])
  return (
    <div ref={ref} className={`cursor-light relative ${className ?? ''}`}>
      {children}
    </div>
  )
}

/** Mounts children only once scrolled into view, so chart animations start when seen. */
export function WhenVisible({ children, className, minHeight }: { children: React.ReactNode; className?: string; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, margin: '-15% 0px' })
  return <div ref={ref} className={className} style={{ minHeight }}>{seen ? children : null}</div>
}
