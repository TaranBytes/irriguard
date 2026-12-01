import { Reveal } from '@/components/Reveal'
export function Soon({ title, day }: { title: string; day: string }) {
  return (
    <div className="mx-auto grid min-h-[80vh] max-w-[1400px] place-items-center px-6 pt-24">
      <Reveal className="text-center">
        <div className="eyebrow">In progress</div>
        <h2 className="mt-3 text-[clamp(40px,6vw,80px)] font-normal tracking-[-0.045em]">{title} <span className="serif-accent">is coming.</span></h2>
        <p className="mt-3 text-mut">Being built on {day}.</p>
      </Reveal>
    </div>
  )
}
