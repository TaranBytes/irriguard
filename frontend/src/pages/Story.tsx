import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react'
import { useQuery } from '@tanstack/react-query'
import Lenis from 'lenis'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { Bar, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { api, decisionQuery, type ClimMonth } from '@/lib/api'
import { useTheme } from '@/lib/theme'
import { Ribbon } from '@/components/Ribbon'
import { CountUp } from '@/components/CountUp'
import { Reveal, WordRise } from '@/components/Reveal'
import { ScrollText } from '@/components/ScrollText'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function Story() {
  const { dark } = useTheme()
  const scrollRef = useRef(0)
  const hero = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] })
  useMotionValueEvent(scrollYProgress, 'change', (v) => { scrollRef.current = v })
  const headY = useTransform(scrollYProgress, [0, 1], [0, -120])
  const headO = useTransform(scrollYProgress, [0, 0.7], [1, 0])
  const ribbonScale = useTransform(scrollYProgress, [0, 1], [1, 1.25])

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ lerp: 0.09 })
    let raf = 0
    const loop = (t: number) => { lenis.raf(t); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); lenis.destroy() }
  }, [])

  const { data: dec } = useQuery(decisionQuery({ date: '2026-04-15' }))
  const { data: clim } = useQuery({ queryKey: ['clim'], queryFn: () => api<ClimMonth[]>('/weather/climatology') })
  const climData = (clim?.data ?? []).map((m) => ({ ...m, name: MONTHS[m.month - 1], et0_month: m.et0_mm * 30.4, rain_month: m.command_rain_mm * 30.4 }))

  return (
    <div className="overflow-x-clip">
      {/* HERO */}
      <section ref={hero} className="relative min-h-[100svh] px-[max(24px,env(safe-area-inset-left))] pb-10 pt-28">
        <motion.div style={{ scale: ribbonScale }} className="pointer-events-auto absolute inset-0 -z-0">
          <Ribbon dark={dark} scrollRef={scrollRef} className="absolute inset-0" />
        </motion.div>
        <div className="relative mx-auto flex min-h-[calc(100svh-9rem)] max-w-[1400px] flex-col justify-between">
          <motion.p
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 1, delay: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="ml-auto max-w-[440px] text-right text-[22px] font-light leading-snug text-mut md:text-[26px]"
          >
            Daily canal-release advice for Ukai Reservoir, worked out from 25 years of satellite weather and a crop water model.
          </motion.p>
          <motion.div style={{ y: headY, opacity: headO }}>
            <h1 className="text-[clamp(56px,9.5vw,148px)] font-normal leading-[0.92] tracking-[-0.045em]">
              <WordRise text="Every drop," delay={0.2} />
              <br />
              <WordRise text="right on time." className="serif-accent text-[1.06em]" delay={0.45} />
            </h1>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.8 }} className="mt-8 flex flex-wrap items-center gap-4">
              <Link to="/console" className="group inline-flex items-center gap-2 rounded-full bg-water px-6 py-3.5 text-[15px] font-medium text-white shadow-[0_10px_30px_-10px] shadow-water/60 transition hover:brightness-110">
                Open the console <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <span className="text-sm text-mut">Research prototype · it advises, operators decide</span>
            </motion.div>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }} className="mx-auto mt-10 flex flex-col items-center gap-2 text-[11px] tracking-[0.3em] text-mut">
            SCROLL DOWN
            <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.8 }}><ChevronDown className="size-4" /></motion.span>
          </motion.div>
        </div>
      </section>

      {/* STATS */}
      <section className="mx-auto max-w-[1300px] px-6 py-20">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Days of weather analysed', v: 9754, d: 0, unit: '', p: 'verified' as const, foot: 'NASA POWER + GPM IMERG, 2000–2026' },
            { label: 'Reference ET per year', v: 1897, d: 0, unit: 'mm', p: 'verified' as const, foot: 'FAO-56 Penman–Monteith' },
            { label: 'Crop water demand per year', v: 2.8, d: 1, unit: 'BCM', p: 'model' as const, foot: '6 zones, 2 canals' },
            { label: 'Release advised, 15 Apr 2026', v: dec?.data.recommendation.release_cumecs ?? 0, d: 0, unit: 'm³/s', p: 'model' as const, foot: `${Math.round((dec?.data.recommendation.demand_met ?? 0) * 100)}% of demand met` },
          ].map((s, i) => (
            <Reveal key={s.label} delay={i * 0.08} className="card flex flex-col justify-between gap-6 p-7">
              <div className="flex items-start justify-between gap-2 text-[13px] text-mut">{s.label}<ProvenanceBadge p={s.p} /></div>
              <div>
                <div className="num text-[56px] font-semibold leading-none tracking-[-0.05em]"><CountUp value={s.v} decimals={s.d} duration={2.2} />{s.unit && <span className="ml-1.5 text-xl font-normal text-mut">{s.unit}</span>}</div>
                <div className="mt-3 text-xs text-dim">{s.foot}</div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* STATEMENT */}
      <section className="mx-auto max-w-[1100px] px-6 py-24">
        <ScrollText
          className="text-[clamp(30px,4.2vw,58px)] font-normal leading-[1.12] tracking-[-0.03em]"
          accent={['half', 'dry']}
          text="Canal water can lose up to half of itself before it reaches a field. Irriguard works out how much Ukai should release each morning, so less is wasted and no zone is left dry."
        />
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-[1300px] px-6 py-20">
        <Reveal className="text-center">
          <h2 className="text-[clamp(36px,5vw,64px)] font-semibold tracking-[-0.04em]">How it works</h2>
          <p className="mt-3 text-lg text-mut">A recommendation, <span className="serif-accent text-[1.15em]">never</span> a command.</p>
        </Reveal>
        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { t: 'Sense', d: 'Satellite rainfall over the catchment and fields, and reanalysis weather for four points in the command area.' },
            { t: 'Estimate', d: 'Crop water need per zone: FAO-56 crop coefficients × reference ET, minus the rain the soil holds.' },
            { t: 'Optimise', d: 'A linear programme plans 10 days of canal releases within storage, canal capacity and a dry-season reserve.' },
            { t: 'Advise', d: 'Day one goes to the operator with the reasons behind it. Tomorrow it is solved again with new data.' },
          ].map((s, i) => (
            <Reveal key={s.t} delay={i * 0.1} className="card group p-7 transition-transform duration-500 hover:-translate-y-1">
              <div className="grid size-8 place-items-center rounded-full bg-raised text-sm font-medium shadow-sm">{i + 1}</div>
              <h3 className="mt-10 text-xl font-semibold tracking-tight">{s.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-mut">{s.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CLIMATE */}
      <section className="mx-auto max-w-[1300px] px-6 py-20">
        <Reveal className="card overflow-hidden p-8 md:p-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="eyebrow">The command area, 2001–2025</div>
              <h2 className="mt-3 max-w-[640px] text-[clamp(30px,3.6vw,48px)] font-semibold leading-tight tracking-[-0.04em]">
                95% of the rain falls in four months. <span className="serif-accent font-normal">The other eight run on the reservoir.</span>
              </h2>
            </div>
            <div className="flex gap-5 text-sm text-mut">
              <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-water" />Rain, mm/month</span>
              <span className="flex items-center gap-2"><span className="h-0.5 w-5 rounded bg-sun" />Reference ET, mm/month</span>
              <ProvenanceBadge p="verified" />
            </div>
          </div>
          <div className="mt-10 h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={climData} margin={{ left: 0, right: 0, top: 10 }}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--mut)', fontSize: 13 }} />
                <Tooltip cursor={{ fill: 'var(--line)' }} contentStyle={{ background: 'var(--raised)', border: '1px solid var(--line)', borderRadius: 14, fontSize: 13 }} formatter={(v, n) => [`${Math.round(Number(v))} mm`, n === 'rain_month' ? 'Rain' : 'Reference ET']} />
                <Bar dataKey="rain_month" fill="var(--water)" radius={[10, 10, 4, 4]} animationDuration={1600} />
                <Line dataKey="et0_month" stroke="var(--sun)" strokeWidth={3} dot={{ r: 4, fill: 'var(--sun)', strokeWidth: 0 }} type="monotone" animationDuration={2000} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Reveal>
      </section>

      {/* HONEST */}
      <section className="mx-auto max-w-[1300px] px-6 py-20">
        <Reveal className="text-center">
          <h2 className="text-[clamp(36px,5vw,64px)] font-semibold tracking-[-0.04em]">Honest by design</h2>
          <p className="mt-3 text-lg text-mut">Every number on every screen says where it came from.</p>
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {([
            ['verified', 'Measured by satellites or ground stations, or computed directly from them.'],
            ['model', 'Worked out by Irriguard’s demand model or optimiser.'],
            ['literature', 'Published coefficients, such as FAO-56 crop factors.'],
            ['simulated', 'A stand-in until the real series arrives, like Ukai storage from India-WRIS.'],
          ] as const).map(([p, d], i) => (
            <Reveal key={p} delay={i * 0.08} className="card p-6">
              <ProvenanceBadge p={p} className="text-xs" />
              <p className="mt-4 text-[15px] leading-relaxed text-mut">{d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-[1300px] px-6 pb-28 pt-10 text-center">
        <Reveal>
          <h2 className="text-[clamp(40px,6vw,88px)] font-normal leading-none tracking-[-0.045em]">See what Ukai <span className="serif-accent">should</span> release.</h2>
          <Link to="/console" className="group mt-10 inline-flex items-center gap-2 rounded-full bg-water px-7 py-4 text-base font-medium text-white transition hover:brightness-110">
            Open the console <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </Reveal>
      </section>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1300px] flex-wrap justify-between gap-4 px-6 py-7 text-sm text-mut">
          <span>© 2026 Irriguard · BTech major project</span>
          <span>Decision support only. It never controls the dam.</span>
        </div>
      </footer>
    </div>
  )
}
