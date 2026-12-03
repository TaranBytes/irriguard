import { Suspense, lazy, useEffect, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ArrowUpRight, CalendarX, ChevronDown, MessageSquareText, ShieldCheck } from 'lucide-react'
import { Bar, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, decisionQuery, type ClimMonth } from '@/lib/api'
import { useTheme } from '@/lib/theme'
import { EASE, prefersReducedMotion, quality } from '@/lib/device'
import { CountUp } from '@/components/CountUp'
import { ScrollText } from '@/components/ScrollText'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { CursorLight, RevealGroup, RevealItem, Tilt, WhenVisible } from '@/components/Motion'

const Ribbon = lazy(() => import('@/components/Ribbon'))
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Headline line that slides up out of a mask. */
function Line1({ children, delay, className }: { children: React.ReactNode; delay: number; className?: string }) {
  return (
    <span className="block overflow-hidden pb-[0.08em]">
      <motion.span className={`block ${className ?? ''}`} initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.85, delay, ease: EASE }}>
        {children}
      </motion.span>
    </span>
  )
}

export function Story() {
  const { dark } = useTheme()
  const q = useMemo(() => quality(), [])
  const still = useMemo(() => prefersReducedMotion(), [])
  const progress = useRef(0)
  const pointer = useRef({ x: 0, y: 0, active: false })
  const hero = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (v) => { progress.current = v })

  const headO = useTransform(scrollYProgress, [0, 0.28], [1, 0])
  const headY = useTransform(scrollYProgress, [0, 0.3], [0, -80])
  const axisO = useTransform(scrollYProgress, [0.5, 0.72], [0, 1])
  const axisY = useTransform(scrollYProgress, [0.5, 0.72], [16, 0])

  useEffect(() => {
    if (q === 'low') return
    const move = (e: PointerEvent) => {
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: -((e.clientY / window.innerHeight) * 2 - 1), active: true }
    }
    const leave = () => { pointer.current.active = false }
    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    return () => { window.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave) }
  }, [q])

  const { data: dec } = useQuery(decisionQuery({ date: '2023-05-13' }))
  const { data: clim } = useQuery({ queryKey: ['clim'], queryFn: () => api<ClimMonth[]>('/weather/climatology') })
  const { data: annual } = useQuery({ queryKey: ['annual'], queryFn: () => api<{ year: number; et0_mm: number; command_rain_mm: number }[]>('/weather/annual') })
  const climData = (clim?.data ?? []).map((m) => ({ ...m, name: MONTHS[m.month - 1], et0_month: m.et0_mm * 30.4, rain_month: m.command_rain_mm * 30.4 }))
  const ann = annual?.data ?? []
  const meanRain = ann.length ? ann.reduce((s, y) => s + y.command_rain_mm, 0) / ann.length : 0
  const meanEt = ann.length ? ann.reduce((s, y) => s + y.et0_mm, 0) / ann.length : 0
  const tot = climData.reduce((s, m) => s + m.rain_month, 0)
  const monsoonShare = tot ? (climData.filter((m) => m.month >= 6 && m.month <= 9).reduce((s, m) => s + m.rain_month, 0) / tot) * 100 : 0

  return (
    <div className="overflow-x-clip">
      {/* HERO: pinned while the ribbon straightens into the rainfall bars */}
      <section ref={hero} className="relative h-[190svh] md:h-[230svh]">
        <div className="sticky top-0 h-svh overflow-hidden">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.1 }} className="absolute inset-0">
            <Suspense fallback={null}>
              <Ribbon dark={dark} progress={progress} pointer={pointer} q={q} still={still} className="absolute inset-0" />
            </Suspense>
          </motion.div>

          <motion.div style={{ opacity: headO, y: headY }} className="relative mx-auto flex h-full max-w-[1400px] flex-col justify-between px-6 pb-8 pt-28">
            <motion.p
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.75, ease: EASE }}
              className="ml-auto max-w-[440px] text-right text-[22px] font-light leading-snug text-mut md:text-[26px]"
            >
              Daily canal-release advice for Ukai Reservoir, worked out from 25 years of satellite weather and a crop water model.
            </motion.p>
            <div>
              <h1 className="text-[clamp(56px,9.5vw,148px)] font-normal leading-[0.94] tracking-[-0.045em]">
                <Line1 delay={0.15}>Every drop,</Line1>
                <Line1 delay={0.35} className="serif-accent text-[1.06em]">right on time.</Line1>
              </h1>
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85, duration: 0.55, ease: EASE }} className="mt-8 flex flex-wrap items-center gap-4">
                <Link to="/console" className="press group inline-flex items-center gap-2 rounded-full bg-water px-6 py-3.5 text-[15px] font-medium text-white shadow-[0_10px_30px_-12px] shadow-water/70 hover:brightness-110">
                  Open the console <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <span className="text-sm text-mut">Research prototype · it advises, operators decide</span>
              </motion.div>
            </div>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1, duration: 0.5 }} className="mx-auto flex flex-col items-center gap-2 text-[11px] tracking-[0.3em] text-mut">
              SCROLL
              <motion.span animate={still ? {} : { y: [0, 5, 0] }} transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}><ChevronDown className="size-4" /></motion.span>
            </motion.div>
          </motion.div>

          {/* Axis + caption that appear as the blades settle into bars */}
          <motion.div style={{ opacity: axisO, y: axisY }} className="pointer-events-none absolute inset-0">
            <div className="absolute left-[6%] top-[16%] max-w-[560px]">
              <div className="eyebrow">Command area · monthly rainfall, 2001–2025</div>
              <h2 className="mt-3 text-[clamp(30px,3.6vw,52px)] font-semibold leading-[1.05] tracking-[-0.04em]">
                Water arrives in four months. <span className="serif-accent font-normal">The fields need it all year.</span>
              </h2>
            </div>
            <div className="absolute inset-x-[8%] bottom-[20%] h-px bg-line" />
            <div className="absolute inset-x-[8%] bottom-[15%] flex justify-between text-xs text-mut">
              {MONTHS.map((m) => <span key={m} className="w-0 whitespace-nowrap text-center [text-indent:-0.9em]">{m}</span>)}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ANALYTICS: the chart the ribbon handed over to */}
      <section className="relative mx-auto -mt-[12svh] max-w-[1300px] px-6 pb-20">
        <CursorLight className="card-primary overflow-hidden p-8 md:p-12">
          <RevealGroup className="flex flex-wrap items-end justify-between gap-8">
            <RevealItem>
              <div className="eyebrow">Rain vs crop water need</div>
              <h2 className="mt-3 max-w-[620px] text-[clamp(28px,3.2vw,44px)] font-semibold leading-tight tracking-[-0.04em]">
                For eight months a year, <span className="serif-accent font-normal">the reservoir is the rain.</span>
              </h2>
            </RevealItem>
            <RevealItem className="flex gap-8">
              {[
                { l: 'Rain per year', v: meanRain, u: 'mm' },
                { l: 'Falls Jun–Sep', v: monsoonShare, u: '%' },
                { l: 'Reference ET per year', v: meanEt, u: 'mm' },
              ].map((s) => (
                <div key={s.l}>
                  <div className="text-xs text-mut">{s.l}</div>
                  <div className="num mt-1 text-3xl font-semibold"><CountUp value={s.v} duration={1.8} /><span className="ml-1 text-sm font-normal tracking-normal text-mut">{s.u}</span></div>
                </div>
              ))}
            </RevealItem>
          </RevealGroup>
          <div className="mt-6 flex flex-wrap items-center gap-5 text-sm text-mut">
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-water" />Rain, mm/month</span>
            <span className="flex items-center gap-2"><span className="h-0.5 w-5 rounded bg-sun" />Reference ET, mm/month</span>
            <ProvenanceBadge p="verified" />
          </div>
          <WhenVisible className="mt-6 h-[320px]" minHeight={320}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="h-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={climData} margin={{ left: 0, right: 0, top: 10 }}>
                  <XAxis dataKey="name" axisLine={{ stroke: 'var(--line)' }} tickLine={false} tick={{ fill: 'var(--mut)', fontSize: 13 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--dim)', fontSize: 11 }} width={36} />
                  <Tooltip cursor={{ fill: 'var(--line)' }} contentStyle={{ background: 'var(--raised)', border: '1px solid var(--line)', borderRadius: 14, fontSize: 13 }} formatter={(v, n) => [`${Math.round(Number(v))} mm`, n === 'rain_month' ? 'Rain' : 'Reference ET']} />
                  <Bar dataKey="rain_month" fill="var(--water)" radius={[10, 10, 3, 3]} animationBegin={150} animationDuration={1100} animationEasing="ease-out" />
                  <Line dataKey="et0_month" stroke="var(--sun)" strokeWidth={3} dot={{ r: 4, fill: 'var(--sun)', strokeWidth: 0 }} type="monotone" animationBegin={700} animationDuration={1400} animationEasing="ease-in-out" />
                </ComposedChart>
              </ResponsiveContainer>
            </motion.div>
          </WhenVisible>
        </CursorLight>
      </section>

      {/* WHY: Kerny-style trio */}
      <section className="mx-auto max-w-[1300px] px-6 py-16">
        <RevealGroup className="grid gap-10 text-center md:grid-cols-3">
          {[
            { icon: CalendarX, t: 'No fixed schedules', d: 'Releases follow what crops need today, not a calendar written years ago.' },
            { icon: MessageSquareText, t: 'No numbers without context', d: 'Every value says where it came from and what it means in plain words.' },
            { icon: ShieldCheck, t: 'No black box', d: 'The plan shows its reasons. People decide; Irriguard advises.' },
          ].map((c) => (
            <RevealItem key={c.t} className="flex flex-col items-center">
              <div className="grid size-16 place-items-center rounded-[22px] bg-raised shadow-[0_12px_30px_-12px_rgb(17_18_20/0.25)]"><c.icon className="size-7 text-water" strokeWidth={1.6} /></div>
              <h3 className="mt-6 text-[28px] font-medium leading-tight tracking-[-0.03em]">{c.t}</h3>
              <p className="mt-2 max-w-[300px] text-[15px] leading-relaxed text-mut">{c.d}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </section>

      {/* WORKSPACE: dark section with feature panels */}
      <section className="section-dark py-24">
        <div className="mx-auto max-w-[1300px] px-6">
          <div className="flex items-center gap-2 text-sm text-white/60"><span className="text-water">▶</span>One simple workspace</div>
          <h2 className="mt-4 max-w-[860px] text-[clamp(34px,4.8vw,68px)] font-medium leading-[1.02] tracking-[-0.04em]">Everything you need to plan a day of water</h2>
          <div className="mt-12 grid gap-4 lg:grid-cols-2">
            {[
              { to: '/console', t: 'Console', d: 'Today’s release, the map of zones and the reservoir at a glance.', c: 'grain-blue', big: true },
              { to: '/reservoir', t: 'Reservoir', d: 'Fifteen years of real Ukai storage.', c: 'grain-dusk' },
              { to: '/demand', t: 'Crop demand', d: 'Crop thirst read from satellite greenness.', c: 'grain-night' },
              { to: '/release', t: 'Release plan', d: 'Ten days ahead, and a full season replayed.', c: 'grain-dusk' },
              { to: '/scenarios', t: 'Scenarios', d: 'Dry year? Heatwave? See the plan respond.', c: 'grain-aurora' },
            ].map((f, i) => (
              <motion.div key={f.to} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06, duration: 0.7, ease: EASE }} className={f.big ? 'lg:col-span-2' : ''}>
                <Link to={f.to} className={`${f.c} panel-xl group relative flex min-h-[260px] flex-col justify-end overflow-hidden p-10 transition-transform duration-500 hover:-translate-y-1 ${f.big ? 'lg:min-h-[360px]' : ''}`}>
                  <h3 className={`${f.big ? 'text-[clamp(48px,6vw,96px)]' : 'text-[clamp(34px,3.4vw,52px)]'} font-medium leading-none tracking-[-0.045em]`}>{f.t}</h3>
                  <p className="mt-4 max-w-[460px] text-lg text-white/80">{f.d}</p>
                  <ArrowUpRight className="absolute right-8 top-8 size-8 text-white/70 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" />
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* GUIDE band */}
      <section className="grain-blue">
        <div className="mx-auto flex max-w-[1300px] flex-wrap items-center justify-between gap-6 px-6 py-12">
          <h2 className="text-3xl font-medium tracking-tight">New to irrigation terms?</h2>
          <p className="max-w-[520px] text-white/85">MCM, m³/s, crop factor, NDVI… The guide explains every unit and screen in everyday words.</p>
          <Link to="/guide" className="press flex items-center gap-2 rounded-full bg-white px-6 py-3 font-medium text-[#111]">Read the guide <ArrowUpRight className="size-4" /></Link>
        </div>
      </section>

      {/* STATS */}
      <CursorLight className="mx-auto max-w-[1300px] px-6 py-16">
        <RevealGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Days of weather analysed', v: 9754, d: 0, unit: '', p: 'verified' as const, foot: 'NASA POWER + IMD / GPM IMERG rain, 2000–2026' },
            { label: 'Reference ET per year', v: meanEt || 1897, d: 0, unit: 'mm', p: 'verified' as const, foot: 'FAO-56 Penman–Monteith' },
            { label: 'Crop water demand per year', v: 2.8, d: 1, unit: 'BCM', p: 'model' as const, foot: '6 zones, 3 main canals' },
            { label: 'Release advised, 13 May 2023', v: dec?.data.recommendation.release_cumecs ?? 0, d: 0, unit: 'm³/s', p: 'model' as const, foot: `${Math.round((dec?.data.recommendation.demand_met ?? 0) * 100)}% of demand met` },
          ].map((s) => (
            <RevealItem key={s.label} className="card lift flex flex-col justify-between gap-6 p-7">
              <div className="flex items-start justify-between gap-2 text-[13px] text-mut">{s.label}<ProvenanceBadge p={s.p} /></div>
              <div>
                <div className="num text-[56px] font-semibold leading-none tracking-[-0.05em]"><CountUp value={s.v} decimals={s.d} duration={2} />{s.unit && <span className="ml-2 text-xl font-normal tracking-normal text-mut">{s.unit}</span>}</div>
                <div className="mt-3 text-xs text-dim">{s.foot}</div>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </CursorLight>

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
        <RevealGroup className="text-center">
          <RevealItem><h2 className="text-[clamp(36px,5vw,64px)] font-semibold tracking-[-0.04em]">How it works</h2></RevealItem>
          <RevealItem><p className="mt-3 text-lg text-mut">A recommendation, <span className="serif-accent text-[1.15em]">never</span> a command.</p></RevealItem>
        </RevealGroup>
        <RevealGroup className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { t: 'Sense', d: 'Gauge and satellite rainfall, MODIS crop greenness (NDVI) for every zone, reanalysis weather, and Ukai storage from India-WRIS and CWC.' },
            { t: 'Estimate', d: 'Crop water need per zone: a crop factor read from NDVI × reference ET, minus the rain the soil holds.' },
            { t: 'Optimise', d: 'A linear programme plans 10 days of canal releases within storage, canal capacity and a dry-season reserve.' },
            { t: 'Advise', d: 'Day one goes to the operator with the reasons behind it. Tomorrow it is solved again with new data.' },
          ].map((s, i) => (
            <RevealItem key={s.t} className="card lift group p-7">
              <div className="grid size-8 place-items-center rounded-full bg-raised text-sm font-medium shadow-sm transition-colors duration-300 group-hover:bg-water group-hover:text-white">{i + 1}</div>
              <h3 className="mt-10 text-xl font-semibold tracking-tight">{s.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-mut">{s.d}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </section>

      {/* HONEST */}
      <CursorLight className="mx-auto max-w-[1300px] px-6 py-20">
        <RevealGroup className="text-center">
          <RevealItem><h2 className="text-[clamp(36px,5vw,64px)] font-semibold tracking-[-0.04em]">Honest by design</h2></RevealItem>
          <RevealItem><p className="mt-3 text-lg text-mut">Every number on every screen says where it came from.</p></RevealItem>
        </RevealGroup>
        <RevealGroup className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {([
            ['verified', 'Measured by satellites or ground stations, or computed directly from them.'],
            ['model', 'Worked out by Irriguard’s demand model or optimiser.'],
            ['literature', 'Published coefficients, such as FAO-56 crop factors.'],
            ['simulated', 'A stand-in only where no real series exists yet, such as storage after May 2025.'],
          ] as const).map(([p, d]) => (
            <RevealItem key={p}>
              <Tilt className="honest-card h-full rounded-[28px] p-6">
                <ProvenanceBadge p={p} className="text-xs" />
                <p className="mt-4 text-[15px] leading-relaxed text-mut">{d}</p>
              </Tilt>
            </RevealItem>
          ))}
        </RevealGroup>
      </CursorLight>

      {/* CTA */}
      <section className="mx-auto max-w-[1300px] px-6 pb-28 pt-10 text-center">
        <RevealGroup>
          <RevealItem><h2 className="text-[clamp(40px,6vw,88px)] font-normal leading-none tracking-[-0.045em]">See what Ukai <span className="serif-accent">should</span> release.</h2></RevealItem>
          <RevealItem>
            <Link to="/console" className="press group mt-10 inline-flex items-center gap-2 rounded-full bg-water px-7 py-4 text-base font-medium text-white hover:brightness-110">
              Open the console <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </RevealItem>
        </RevealGroup>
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
