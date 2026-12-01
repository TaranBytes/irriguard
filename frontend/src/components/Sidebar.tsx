import { NavLink, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { LayoutDashboard, Waves, Sprout, SlidersHorizontal, GitCompareArrows, Database, CloudSun } from 'lucide-react'

export const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/reservoir', label: 'Reservoir', icon: Waves },
  { to: '/demand', label: 'Crop demand', icon: Sprout },
  { to: '/weather', label: 'Weather & ET', icon: CloudSun },
  { to: '/release', label: 'Release plan', icon: SlidersHorizontal },
  { to: '/scenarios', label: 'Scenarios', icon: GitCompareArrows },
  { to: '/data', label: 'Data sources', icon: Database },
]

export function Sidebar() {
  const { pathname } = useLocation()
  return (
    <aside className="relative z-20 flex w-[68px] shrink-0 flex-col items-center gap-1 border-r border-line bg-ink-950/80 py-4 backdrop-blur-xl">
      <div className="mb-5 grid size-10 place-items-center rounded-xl bg-gradient-to-br from-water to-water-deep shadow-[0_0_24px_-4px] shadow-water/60">
        <svg viewBox="0 0 24 24" className="size-5 text-ink-950" fill="currentColor"><path d="M12 2.5c4 5.2 6.4 8.5 6.4 11.2a6.4 6.4 0 1 1-12.8 0C5.6 11 8 7.7 12 2.5z" /></svg>
      </div>
      {NAV.map(({ to, label, icon: Icon }) => {
        const active = to === '/' ? pathname === '/' : pathname.startsWith(to)
        return (
          <NavLink key={to} to={to} className="group relative grid size-11 place-items-center rounded-xl text-mut transition-colors hover:text-fg" aria-label={label}>
            {active && (
              <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-water/12 ring-1 ring-water/30" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
            )}
            <Icon className={`relative size-[19px] ${active ? 'text-water' : ''}`} strokeWidth={1.75} />
            <span className="pointer-events-none absolute left-[54px] whitespace-nowrap rounded-md bg-ink-700 px-2 py-1 text-xs text-fg opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-1 group-hover:opacity-100">{label}</span>
          </NavLink>
        )
      })}
    </aside>
  )
}
