import * as Slider from '@radix-ui/react-slider'

export function SliderField({ id, label, value, min, max, step, fmt, onChange }: { id: string; label: string; value: number; min: number; max: number; step: number; fmt: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm text-mut">{label}</label>
        <span className="num text-sm font-semibold">{fmt(value)}</span>
      </div>
      <Slider.Root id={id} className="relative mt-3 flex h-5 touch-none select-none items-center" value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0])} aria-label={label}>
        <Slider.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-raised">
          <Slider.Range className="absolute h-full rounded-full bg-water" />
        </Slider.Track>
        <Slider.Thumb className="block size-5 rounded-full border-2 border-water bg-bg shadow-md transition-transform duration-150 hover:scale-110 focus-visible:scale-110 active:scale-95" />
      </Slider.Root>
    </div>
  )
}
