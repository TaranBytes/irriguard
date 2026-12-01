import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react'

/** Words brighten one by one as the paragraph scrolls through the viewport. */
export function ScrollText({ text, className, accent = [] }: { text: string; className?: string; accent?: string[] }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] })
  const words = text.split(' ')
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <Word key={i} p={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} accent={accent.includes(w.replace(/[.,]/g, ''))}>
          {w}
        </Word>
      ))}
    </p>
  )
}

function Word({ p, range, children, accent }: { p: MotionValue<number>; range: [number, number]; children: string; accent: boolean }) {
  const opacity = useTransform(p, range, [0.16, 1])
  return (
    <motion.span style={{ opacity }} className={accent ? 'serif-accent' : undefined}>
      {children}{' '}
    </motion.span>
  )
}
