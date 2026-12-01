import Lenis from 'lenis'
import { isFinePointer, prefersReducedMotion } from './device'

let lenis: Lenis | null = null

/** Light smooth scrolling on desktop only; touch keeps native scrolling. */
export function startSmoothScroll() {
  if (lenis || prefersReducedMotion() || !isFinePointer()) return
  lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1, prevent: (node) => !!node.closest?.('[data-lenis-prevent]') })
  const loop = (t: number) => { lenis?.raf(t); requestAnimationFrame(loop) }
  requestAnimationFrame(loop)
}
export const scrollTop = () => (lenis ? lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0))
