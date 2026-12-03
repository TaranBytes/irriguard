import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, CalendarDays, Droplets, Gauge, Layers, Map, Mountain, Ruler, Satellite, Sprout, Sun, Waves } from 'lucide-react'
import { EASE } from '@/lib/device'
import { RevealGroup, RevealItem } from '@/components/Motion'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { SliderField } from '@/components/SliderField'
import { RollingNumber } from '@/components/RollingNumber'

const UNITS = [
  { u: 'MCM', name: 'Million cubic metres', icon: Waves, plain: 'A volume of water. 1 MCM is one billion litres.', feel: '≈ 400 Olympic swimming pools', where: 'Reservoir storage, daily demand' },
  { u: 'BCM', name: 'Billion cubic metres', icon: Waves, plain: '1,000 MCM. Used for very large amounts, like a whole year of water.', feel: 'Ukai holds about 6.7 BCM of usable water when full', where: 'Yearly totals' },
  { u: 'MCM/day', name: 'Million cubic metres per day', icon: Droplets, plain: 'How much water is needed or released in one day.', feel: '12 MCM/day ≈ 4,800 pools a day', where: 'Crop demand, release volumes' },
  { u: 'm³/s', name: 'Cubic metres per second ("cumecs")', icon: Gauge, plain: 'How fast water flows through a canal or gate. 1 m³/s is 1,000 litres every second.', feel: '1 m³/s for a full day = 0.0864 MCM', where: 'Recommended release, canal capacity' },
  { u: 'mm', name: 'Millimetres of water', icon: Ruler, plain: 'Depth of water spread over the ground, the same way rain is measured.', feel: '1 mm on 1 hectare = 10,000 litres', where: 'Rainfall, crop water use, soil water' },
  { u: 'mm/day', name: 'Millimetres per day', icon: Sun, plain: 'How much water the ground and plants lose to the air in a day.', feel: 'A hot April day in Surat: 7–8 mm', where: 'Reference ET, crop ET' },
  { u: 'ET', name: 'Evapotranspiration', icon: Sun, plain: 'Water that leaves fields as vapour: evaporating from soil and "breathed out" by leaves. It is what crops use.', feel: 'Reference ET is for a short, well-watered lawn', where: 'Weather screens, demand' },
  { u: 'Kc', name: 'Crop factor', icon: Sprout, plain: 'How thirsty a field is compared with that lawn. 0.5 means half as thirsty, 1.2 means more.', feel: 'Bare soil ≈ 0.2 · mature sugarcane ≈ 1.25', where: 'Zone details, crop demand' },
  { u: 'NDVI', name: 'Greenness index from satellites', icon: Satellite, plain: 'A 0–1 score of how green and leafy the land looks from space. Greener means more crop, more water use.', feel: 'Desert ≈ 0.1 · lush crops ≈ 0.8', where: 'Crop demand screen' },
  { u: '% full', name: 'Share of usable (live) storage', icon: Layers, plain: 'How much of the usable water in the reservoir is left. The 684 MCM below the outlets (dead storage) is not counted.', feel: '100 % = 6,730 MCM of usable water at Ukai', where: 'Storage tank, reservoir screen' },
  { u: 'FRL', name: 'Full reservoir level', icon: Mountain, plain: 'The highest normal water level of the lake: 105.16 m above sea level.', feel: 'Above it, gates must spill water', where: 'Reservoir screen' },
  { u: 'MDDL', name: 'Minimum drawdown level', icon: Mountain, plain: 'The lowest level water should be drawn down to: 82.30 m. Below it, outlets and turbines cannot work properly.', feel: 'The "never go below" line', where: 'Storage floor in plans' },
  { u: 'ha / km²', name: 'Hectare, square kilometre', icon: Map, plain: 'Land area. 1 hectare is 100 m × 100 m. 1 km² is 100 hectares.', feel: 'A hectare ≈ 1.4 football pitches', where: 'Zone sizes' },
  { u: '% met', name: 'Demand met', icon: Droplets, plain: 'Of the water the crops need today, how much the plan can deliver.', feel: 'Green ≥ 90 % · amber 70–90 % · red < 70 %', where: 'Map colours, zone bars' },
]

const FAQ = [
  { q: 'Does Irriguard open or close the dam?', a: 'No. It only suggests how much water to release. People at the dam decide and operate the gates.' },
  { q: 'Is the data real?', a: 'Yes where possible: Ukai storage from India-WRIS and CWC, rain from IMD and NASA satellites, crop greenness from NASA MODIS. Anything modelled or assumed is labelled on screen.' },
  { q: 'Why does it ask me to pick a date?', a: 'Weather data ends in June 2026, so Irriguard “replays” past days and shows what it would have advised that morning. It never peeks at the future.' },
  { q: 'Why does it release less water than a fixed schedule?', a: 'A fixed schedule sends the same flow every day. Irriguard sends what the crops need after rain is counted, so less water is wasted and more stays in the lake for summer.' },
  { q: 'What is Today mode and how does it predict?', a: 'Choose Today in the calendar. Irriguard then uses real weather up to today and a 10-day forecast of rain and heat. If rain is coming it eases off before it falls, and if a hot, dry spell is coming it ramps up early, because canal water takes days to arrive. Only day one is advised and tomorrow it plans again with a fresh forecast.' },
  { q: 'Does it shut the canals the moment it rains?', a: 'No. Like real operators, it keeps canals running at a small minimum flow during the irrigation season and lets gates open or close only a little each day, so a storm makes the flow taper down gradually. These are assumed rules, not official ones.' },
  { q: 'What happens in the monsoon?', a: 'Rain usually covers crop needs, so the advice drops close to zero. Satellites see less through clouds, so the crop calendar fills those weeks.' },
  { q: 'How accurate is it?', a: 'The reservoir model follows real storage with a correlation of 0.93. The weather forecast is about 10 % better than “same as usual”. These are prototype numbers, checked on years the model never saw.' },
  { q: 'What are zones A to F?', a: 'Six example areas of the command area so the map can show differences. They are not official boundaries.' },
  { q: 'Who is this for?', a: 'Irrigation officers who plan daily canal releases, and anyone who wants to understand how water from Ukai reaches the fields.' },
]

const STEPS = [
  { t: 'Look', d: 'Check how full Ukai is, how much rain fell, and how hot and dry it has been.', icon: Waves },
  { t: 'Estimate', d: 'Work out how thirsty each zone is, using satellite greenness and the weather.', icon: Sprout },
  { t: 'Plan', d: 'Plan the next 10 days for both canals without emptying the lake or overfilling a canal.', icon: CalendarDays },
  { t: 'Suggest', d: 'Show today’s number with the reasons. A person decides. Tomorrow it starts again.', icon: Gauge },
]

export function Guide() {
  const [q, setQ] = useState(140)
  const rail = useRef<HTMLDivElement>(null)
  const mcm = (q * 86400) / 1e6
  const scroll = (k: number) => rail.current?.scrollBy({ left: k * 420, behavior: 'smooth' })

  return (
    <div className="overflow-x-clip">
      {/* Hero */}
      <section className="mx-auto max-w-[1300px] px-6 pb-16 pt-32">
        <div className="relative max-w-[980px]">
          <motion.div initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.5, duration: 0.5, ease: EASE }} className="absolute -top-14 left-[38%] hidden rounded-2xl bg-raised px-4 py-2.5 text-sm shadow-[0_12px_30px_-10px_rgb(17_18_20/0.25)] md:block">No engineering degree needed.</motion.div>
          <h1 className="text-[clamp(44px,7.4vw,112px)] font-medium leading-[0.95] tracking-[-0.05em]">
            <span className="block overflow-hidden pb-[0.06em]"><motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: EASE }}>Irriguard,</motion.span></span>
            <span className="block overflow-hidden pb-[0.08em]"><motion.span className="block text-water" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.8, delay: 0.12, ease: EASE }}>explained simply.</motion.span></span>
          </h1>
          <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.6, ease: EASE }} className="mt-6 max-w-[640px] text-xl leading-relaxed text-mut">
            A big lake in Gujarat feeds thousands of farms through two long canals. Every morning someone decides how much water to let out. Irriguard helps them get that number right.
          </motion.p>
        </div>
        <RevealGroup className="mt-14 grid gap-4 md:grid-cols-3">
          {[
            { icon: Waves, t: 'The lake', d: 'Ukai Reservoir on the Tapi river stores rain from the monsoon for the rest of the year.' },
            { icon: Map, t: 'The canals', d: 'Three main canals, grouped as left bank and right bank, carry water to farms around Surat, Bardoli and Navsari.' },
            { icon: Sprout, t: 'The fields', d: 'Sugarcane, wheat, rice and vegetables. How much water they need changes every day.' },
          ].map((c) => (
            <RevealItem key={c.t} className="card lift p-7">
              <div className="grid size-12 place-items-center rounded-2xl bg-raised shadow-sm"><c.icon className="size-5 text-water" /></div>
              <h3 className="mt-8 text-2xl font-medium tracking-tight">{c.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-mut">{c.d}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </section>

      {/* Dark: what it does */}
      <section className="section-dark py-24">
        <div className="mx-auto max-w-[1300px] px-6">
          <div className="flex items-center gap-2 text-sm text-white/70"><span className="text-water">▶</span>Every morning</div>
          <h2 className="mt-4 max-w-[860px] text-[clamp(34px,4.6vw,64px)] font-medium leading-[1.02] tracking-[-0.04em]">What Irriguard does, in four steps</h2>
          <RevealGroup className="mt-12 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <RevealItem key={s.t} className={`${i % 2 ? 'grain-night' : 'grain-dusk'} panel-xl relative min-h-[300px] overflow-hidden p-8`}>
                <div className="text-sm text-white/60">Step {i + 1}</div>
                <s.icon className="mt-8 size-9 text-white/90" strokeWidth={1.5} />
                <h3 className="mt-6 text-3xl font-medium tracking-tight">{s.t}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-white/75">{s.d}</p>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      {/* Units */}
      <section className="mx-auto max-w-[1300px] px-6 py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="eyebrow">Glossary</div>
            <h2 className="mt-3 text-[clamp(34px,4.6vw,64px)] font-medium leading-[1.02] tracking-[-0.04em]">The units, <span className="text-water">in everyday terms.</span></h2>
          </div>
          <p className="max-w-[420px] text-mut">Each card says what the unit means, gives something to compare it with, and tells you where you will see it.</p>
        </div>

        {/* Converter */}
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, ease: EASE }} className="grain-blue panel-xl mt-10 grid gap-8 p-8 md:grid-cols-[1fr_1.2fr] md:p-12">
          <div>
            <div className="text-sm text-white/75">Try it</div>
            <h3 className="mt-2 text-3xl font-medium tracking-tight">What does a release of <RollingNumber value={q} /> m³/s mean?</h3>
            <div className="mt-6 rounded-2xl bg-white/10 p-5 [--water:#ffffff] [--raised:rgb(255_255_255/0.2)]">
              <SliderField id="conv" label="Release (m³/s)" value={q} min={0} max={300} step={5} fmt={(v) => `${v} m³/s`} onChange={setQ} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 self-center">
            {[
              { l: 'Litres every second', v: q * 1000, d: 0 },
              { l: 'Million litres a day', v: mcm * 1000, d: 0 },
              { l: 'MCM in a day', v: mcm, d: 1 },
              { l: 'Olympic pools a day', v: (mcm * 1e6) / 2500, d: 0 },
            ].map((k) => (
              <div key={k.l} className="rounded-3xl bg-white/12 p-5 backdrop-blur-sm">
                <div className="text-[clamp(26px,3vw,40px)] font-medium leading-none tracking-tight"><RollingNumber value={k.v} decimals={k.d} /></div>
                <div className="mt-2 text-sm text-white/75">{k.l}</div>
              </div>
            ))}
          </div>
        </motion.div>

        <RevealGroup className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {UNITS.map((u) => (
            <RevealItem key={u.u} className="card lift group flex flex-col p-6">
              <div className="flex items-start justify-between">
                <div className="text-[34px] font-medium leading-none tracking-[-0.03em]">{u.u}</div>
                <u.icon className="size-5 text-dim transition-colors duration-300 group-hover:text-water" />
              </div>
              <div className="mt-2 text-sm font-medium text-mut">{u.name}</div>
              <p className="mt-4 text-[15px] leading-relaxed">{u.plain}</p>
              <div className="mt-auto pt-5">
                <div className="rounded-2xl bg-raised px-4 py-3 text-sm"><span className="text-mut">Think of it as </span>{u.feel}</div>
                <div className="mt-2 text-xs text-dim">You’ll see it in: {u.where}</div>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </section>

      {/* Labels band */}
      <section className="grain-blue">
        <div className="mx-auto grid max-w-[1300px] gap-8 px-6 py-14 md:grid-cols-[1fr_2fr] md:items-center">
          <h2 className="text-3xl font-medium leading-tight tracking-tight">Every number wears a label</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {([['verified', 'Measured by satellites, gauges or the dam, or calculated straight from them.'], ['model', 'Worked out by Irriguard’s own calculations.'], ['literature', 'Taken from published research or reports.'], ['simulated', 'A stand-in until real numbers are available.']] as const).map(([p, d]) => (
              <div key={p} className="flex items-start gap-3"><ProvenanceBadge p={p} className="shrink-0 bg-white text-xs" /><p className="text-sm text-white/85">{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ carousel */}
      <section className="mx-auto max-w-[1300px] px-6 py-24">
        <div className="flex items-end justify-between gap-6">
          <h2 className="text-[clamp(34px,4.6vw,64px)] font-medium leading-[1.02] tracking-[-0.04em]">Questions people ask</h2>
          <div className="flex gap-2">
            <button onClick={() => scroll(-1)} className="press grid size-14 place-items-center rounded-2xl border border-line hover:bg-surface" aria-label="Previous questions"><ArrowLeft className="size-5" /></button>
            <button onClick={() => scroll(1)} className="press grid size-14 place-items-center rounded-2xl border border-line hover:bg-surface" aria-label="Next questions"><ArrowRight className="size-5" /></button>
          </div>
        </div>
        <div ref={rail} data-lenis-prevent className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 [scrollbar-width:none]">
          {FAQ.map((f, i) => (
            <motion.div key={f.q} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05, duration: 0.5, ease: EASE }} className="w-[min(85vw,420px)] shrink-0 snap-start rounded-[36px] bg-raised p-9 shadow-[0_1px_2px_rgb(17_18_20/0.04)]">
              <h3 className="text-2xl font-medium leading-tight tracking-tight">{f.q}</h3>
              <p className="mt-4 text-[15px] leading-relaxed text-mut">{f.a}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="grain-aurora">
        <div className="mx-auto max-w-[1300px] px-6 py-28 text-center">
          <div className="text-sm text-white/80">▶ Ready to look around?</div>
          <h2 className="mx-auto mt-5 max-w-[1000px] text-[clamp(40px,6.6vw,104px)] font-medium leading-[0.98] tracking-[-0.045em]">Every drop, right on time.</h2>
          <Link to="/console" className="press mt-10 inline-flex items-center gap-2 rounded-full bg-white px-7 py-4 text-base font-medium text-[#111] hover:bg-white/90">Open the console <ArrowRight className="size-4" /></Link>
        </div>
      </section>
    </div>
  )
}
