import type { Provenance } from '@/lib/api'
import { cn } from '@/lib/cn'

const META: Record<Provenance, { label: string; cls: string; tip: string }> = {
  verified: { label: 'Verified', cls: 'text-crop bg-crop/10 ring-crop/25', tip: 'Public measured, satellite or reanalysis data, or derived from it' },
  model: { label: 'Model', cls: 'text-water bg-water/10 ring-water/25', tip: 'Output of a model run in Irriguard' },
  literature: { label: 'Literature', cls: 'text-sun bg-sun/10 ring-sun/25', tip: 'Published coefficients (e.g. FAO-56)' },
  simulated: { label: 'Simulated', cls: 'text-sim bg-sim/10 ring-sim/25', tip: 'Demo value until real data is connected' },
}

export function ProvenanceBadge({ p, className }: { p: Provenance; className?: string }) {
  const m = META[p]
  return (
    <span title={m.tip} className={cn('inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ring-inset', m.cls, className)}>
      <span className="size-1 rounded-full bg-current" />
      {m.label}
    </span>
  )
}
