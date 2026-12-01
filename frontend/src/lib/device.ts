/** Capability checks used to scale effects down on phones and weak devices. */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const isFinePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

export function quality(): 'high' | 'low' {
  if (typeof window === 'undefined') return 'low'
  const small = window.innerWidth < 768
  const cores = navigator.hardwareConcurrency ?? 4
  return small || cores <= 4 || !isFinePointer() ? 'low' : 'high'
}

export const EASE = [0.22, 1, 0.36, 1] as const
