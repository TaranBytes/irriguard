import { useState } from 'react'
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
  { to: '/guide', label: 'Guide' },
]

export function Navbar() {
  const { pathname } = useLocation()
  const { dark, toggle } = useTheme()
  const [hover, setHover] = useState<string | null>(null)
  const darkPage = pathname.startsWith('/reservoir')
  return (
    <motion.nav
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`${darkPage ? 'dark' : ''} glass fixed inset-x-4 top-4 z-50 mx-auto flex h-14 max-w-[1080px] items-center justify-between rounded-full pl-6 pr-2 text-fg transition-colors duration-500`}
    >
      <NavLink to="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-water opacity-60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-water" />
        </span>
        Irriguard
      </NavLink>
      <div className="hidden items-center gap-0.5 md:flex" onPointerLeave={() => setHover(null)}>
        {NAV.map(({ to, label }) => {
          const active = pathname.startsWith(to)
          return (
            <NavLink key={to} to={to} onPointerEnter={() => setHover(to)} className={`press relative rounded-full px-3.5 py-1.5 text-[13px] transition-colors duration-200 ${active ? 'text-fg' : 'text-mut hover:text-fg'}`}>
              {hover === to && !active && <motion.span layoutId="nav-hover" className="absolute inset-0 rounded-full bg-surface/60" transition={{ type: 'tween', duration: 0.2, ease: [0.22, 1, 0.36, 1] }} />}
              {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-full bg-surface" transition={{ type: 'tween', duration: 0.35, ease: [0.22, 1, 0.36, 1] }} />}
              <span className="relative">{label}</span>
            </NavLink>
          )
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <button onClick={(e) => toggle({ x: e.clientX, y: e.clientY })} className="press grid size-9 place-items-center rounded-full text-mut hover:bg-surface hover:text-fg" aria-label="Toggle dark mode">
          <motion.span key={String(dark)} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} transition={{ duration: 0.35 }}>
            {dark ? <Sun className="size-[17px]" /> : <Moon className="size-[17px]" />}
          </motion.span>
        </button>
        <NavLink to="/console" className="press rounded-full bg-fg px-5 py-2.5 text-[13px] font-medium text-bg hover:opacity-85">Open console</NavLink>
      </div>
    </motion.nav>
  )
}
