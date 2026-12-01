import { motion } from 'motion/react'
export function Soon({ title, day }: { title: string; day: string }) {
  return (
    <div className="grid h-full place-items-center">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-8 text-center">
        <div className="eyebrow">In progress</div>
        <h2 className="mt-2 text-2xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-mut">Being built on {day}.</p>
      </motion.div>
    </div>
  )
}
