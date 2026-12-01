import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/lib/theme'

export const NAV = [
  { to: '/console', label: 'Console' },
  { to: '/reservoir', label: 'Reservoir' },
  { to: '/demand', label: 'Demand' },
  { to: '/release', label: 'Release plan' },
  { to: '/scenarios', label: 'Scenarios' },
  { to: '/data', label: 'Data' },
]

export function Navbar() {
  const { pathname } = useLocation()
  const { dark, toggle } = useTheme()
  return (
    <motion.nav
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
      className="glass fixed inset-x-4 top-3 z-50 mx-auto flex h-12 max-w-[1400px] items-center justify-between rounded-2xl pl-5 pr-1.5"
    >
      <NavLink to="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-water opacity-60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-water" />
        </span>
        Irriguard
      </NavLink>
      <div className="hidden items-center gap-0.5 md:flex">
        {NAV.map(({ to, label }) => {
          const active = pathname.startsWith(to)
          return (
            <NavLink key={to} to={to} className={`relative rounded-full px-3.5 py-1.5 text-[13px] transition-colors ${active ? 'text-fg' : 'text-mut hover:text-fg'}`}>
              {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-full bg-surface" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
              <span className="relative">{label}</span>
            </NavLink>
          )
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <button onClick={toggle} className="grid size-9 place-items-center rounded-full text-mut transition hover:bg-surface hover:text-fg" aria-label="Toggle dark mode">
          <motion.span key={String(dark)} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} transition={{ duration: 0.35 }}>
            {dark ? <Sun className="size-[17px]" /> : <Moon className="size-[17px]" />}
          </motion.span>
        </button>
        <NavLink to="/console" className="rounded-xl bg-fg px-4 py-2 text-[13px] font-medium text-bg transition hover:opacity-85">Open console</NavLink>
      </div>
    </motion.nav>
  )
}
