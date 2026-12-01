import { createContext, useContext, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { prefersReducedMotion } from './device'

const Ctx = createContext<{ dark: boolean; toggle: (origin?: { x: number; y: number }) => void }>({ dark: false, toggle: () => {} })

/**
 * Theme switch eases every colour over ~700 ms. Where the browser supports
 * view transitions, the new theme also spreads out from the toggle button.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch { /* storage blocked */ }
  }, [dark])

  const toggle = (origin?: { x: number; y: number }) => {
    const root = document.documentElement
    const next = !dark
    const apply = () => { flushSync(() => setDark(next)); root.classList.toggle('dark', next) }
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }
    if (prefersReducedMotion()) return apply()
    if (doc.startViewTransition && origin) {
      const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y))
      const vt = doc.startViewTransition(apply)
      vt.ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`] },
          { duration: 750, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::view-transition-new(root)' },
        )
      })
      return
    }
    root.classList.add('theme-anim')
    apply()
    window.setTimeout(() => root.classList.remove('theme-anim'), 750)
  }
  return <Ctx.Provider value={{ dark, toggle }}>{children}</Ctx.Provider>
}
export const useTheme = () => useContext(Ctx)
