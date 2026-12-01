import { motion, type HTMLMotionProps } from 'motion/react'
import { cn } from '@/lib/cn'

export function Panel({ className, delay = 0, children, ...rest }: HTMLMotionProps<'div'> & { delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
      className={cn('glass rounded-2xl', className)}
      {...rest}
    >
      {children}
    </motion.div>
  )
}
