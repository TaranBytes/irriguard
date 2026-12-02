import { useEffect, useMemo, useRef, useState } from 'react'
import Map, { useControl, type MapRef } from 'react-map-gl/maplibre'
import { MapboxOverlay } from '@deck.gl/mapbox'
import { GeoJsonLayer, PathLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import { TripsLayer } from '@deck.gl/geo-layers'
import type { Layer, PickingInfo } from '@deck.gl/core'
import type { StyleSpecification } from 'maplibre-gl'
import { AnimatePresence, motion } from 'motion/react'
import { CANALS, TAPI_RIVER, UKAI } from '@/lib/demo'
import type { Stress, ZoneDecision } from '@/lib/api'
import { prefersReducedMotion } from '@/lib/device'
import { CAP } from '@/lib/canals'
import { ProvenanceBadge } from './ProvenanceBadge'
import { RollingNumber } from './RollingNumber'

const SATELLITE: StyleSpecification = {
  version: 8,
  sources: {
    sat: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 18,
      attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#0c1117' } },
    { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -0.25, 'raster-brightness-max': 0.85, 'raster-contrast': 0.05 } },
  ],
}

const STRESS_RGB: Record<Stress, [number, number, number]> = {
  low: [47, 208, 138],
  moderate: [245, 165, 36],
  high: [255, 99, 105],
}
const HOME = { center: [73.2, 21.19] as [number, number], zoom: typeof window !== 'undefined' && window.innerWidth < 768 ? 8.3 : 9.15, pitch: 48, bearing: -14 }

type ZoneFeature = { properties: { zone_id: string; name: string }; geometry: { coordinates: number[][][] } }

function DeckOverlay({ layers, onHover, onClick }: { layers: Layer[]; onHover: (i: PickingInfo) => void; onClick: (i: PickingInfo) => void }) {
  const overlay = useControl(() => new MapboxOverlay({ interleaved: false }))
  overlay.setProps({ layers, onHover, onClick, getCursor: ({ isHovering }) => (isHovering ? 'pointer' : 'grab') })
  return null
}

/** Looping water particles along a path, for the flow animation. */
function makeTrips(path: [number, number][], copies: number, loop: number) {
  const d: number[] = [0]
  for (let i = 1; i < path.length; i++) d.push(d[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))
  const total = d[d.length - 1]
  return Array.from({ length: copies }, (_, k) => ({ path, timestamps: d.map((v) => (v / total) * loop * 0.55 + (k * loop) / copies) }))
}
const LOOP = 1000
const centroid = (f: ZoneFeature): [number, number] => {
  const r = f.geometry.coordinates[0]
  return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length]
}

export type MapMode = 'need' | 'supplied'

/** Water-need ramp: pale blue (little need) to deep indigo (high need), 0–6 mm/day. */
export const needColor = (mm: number): [number, number, number] => {
  const t = Math.pow(Math.min(1, Math.max(0, mm / 6)), 0.8)
  return [Math.round(190 - 150 * t), Math.round(225 - 175 * t), Math.round(255 - 60 * t)]
}

type Props = {
  mode?: MapMode
  zoneData?: Record<string, ZoneDecision>
  flow?: { lbc: number; rbc: number }
  hovered: string | null
  selected: string | null
  onHover: (id: string | null) => void
  onSelect: (id: string | null) => void
  recalculating?: boolean
}

export function CommandMap({ mode = 'need', zoneData, flow, hovered, selected, onHover, onSelect, recalculating }: Props) {
  const zd = zoneData ?? {}
  const mapRef = useRef<MapRef>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const [zones, setZones] = useState<ZoneFeature[]>([])
  const [ready, setReady] = useState(false)
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null)
  const [times, setTimes] = useState({ lbc: 0, rbc: 0, river: 0, pulse: 0 })
  const flowRef = useRef(flow)
  flowRef.current = flow

  useEffect(() => {
    fetch('/api/geo/zones').then((r) => r.json()).then((g) => setZones(g.data.features))
  }, [])

  // Flow animation: each canal's particles move at a speed set by its release.
  useEffect(() => {
    if (prefersReducedMotion()) return
    let raf = 0
    let last = performance.now()
    let visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    if (wrap.current) io.observe(wrap.current)
    const acc = { lbc: 0, rbc: 0, river: 0, pulse: 0 }
    const tick = (now: number) => {
      const dt = Math.min(64, now - last)
      last = now
      if (visible && !document.hidden) {
        const f = flowRef.current ?? { lbc: 0, rbc: 0 }
        const rl = f.lbc / CAP.lbc
        const rr = f.rbc / CAP.rbc
        acc.lbc += dt * (0.03 + 0.16 * rl)
        acc.rbc += dt * (0.03 + 0.16 * rr)
        acc.river += dt * (0.05 + 0.1 * ((f.lbc + f.rbc) / 180))
        acc.pulse += dt
        setTimes({ ...acc })
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); io.disconnect() }
  }, [])

  // Focus the selected zone; return home when cleared.
  useEffect(() => {
    const m = mapRef.current
    if (!m || !ready) return
    const f = zones.find((z) => z.properties.zone_id === selected)
    if (f) m.flyTo({ center: centroid(f), zoom: 9.85, pitch: 52, bearing: -10, duration: 1200, essential: true })
    else m.flyTo({ ...HOME, duration: 1200, essential: true })
  }, [selected, ready, zones])

  const focus = hovered ?? selected
  const trips = useMemo(() => Object.fromEntries(CANALS.map((c) => [c.id, makeTrips(c.path, 7, LOOP)])), [])
  const riverTrips = useMemo(() => makeTrips(TAPI_RIVER, 6, LOOP), [])
  const pulse = (times.pulse % 2600) / 2600
  const elev = (id: string) => (ready ? (zd[id]?.demand_mcm ?? 0.5) * 450 + (id === focus ? 1600 : 0) : 0)
  const focusRing = useMemo(() => {
    const f = zones.find((z) => z.properties.zone_id === focus)
    if (!f) return []
    const z = elev(f.properties.zone_id) + 20
    return [{ path: f.geometry.coordinates[0].map(([x, y]) => [x, y, z]), stress: (zd[f.properties.zone_id]?.stress ?? 'low') as Stress }]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zones, focus, zoneData, ready])

  const ratio = (k: 'lbc' | 'rbc') => Math.min(1, (flow?.[k] ?? 0) / CAP[k])

  const layers: Layer[] = [
    new GeoJsonLayer<any>({
      id: 'zones',
      data: zones as never,
      extruded: true,
      pickable: true,
      getElevation: (f: any) => elev(f.properties.zone_id),
      getFillColor: (f: any) => {
        const id = f.properties.zone_id
        const s: Stress = zd[id]?.stress ?? 'low'
        const a = !focus ? 105 : id === focus ? 185 : 42
        const [r, g, b] = mode === 'need' ? needColor(zd[id]?.nir_mm ?? 0) : STRESS_RGB[s]
        const lift = id === focus ? 30 : 0
        return [Math.min(255, r + lift), Math.min(255, g + lift), Math.min(255, b + lift), a]
      },
      material: { ambient: 0.65, diffuse: 0.55, shininess: 24 },
      transitions: { getElevation: { duration: 900, easing: (x: number) => 1 - Math.pow(1 - x, 3) }, getFillColor: { duration: 400 } },
      updateTriggers: { getFillColor: [focus, zoneData, mode], getElevation: [ready, zoneData, focus] },
    }),
    new PathLayer({
      id: 'focus-glow',
      data: focusRing,
      getPath: (d: any) => d.path,
      getColor: (d: any) => [...STRESS_RGB[d.stress as Stress], 70],
      widthMinPixels: 10,
      capRounded: true,
      jointRounded: true,
    }),
    new PathLayer({
      id: 'focus-line',
      data: focusRing,
      getPath: (d: any) => d.path,
      getColor: [255, 255, 255, 235],
      widthMinPixels: 2,
      jointRounded: true,
    }),
    new PathLayer({
      id: 'river-bed',
      data: [{ path: TAPI_RIVER }],
      getPath: (d: any) => d.path,
      getColor: [61, 139, 255, 60],
      getWidth: 900,
      widthMinPixels: 5,
      capRounded: true,
      jointRounded: true,
    }),
    new PathLayer({
      id: 'canal-bed',
      data: CANALS,
      getPath: (d: any) => d.path,
      getColor: [61, 139, 255, 80],
      getWidth: 150,
      widthMinPixels: 2,
      capRounded: true,
      jointRounded: true,
    }),
    new TripsLayer({
      id: 'river-flow',
      data: riverTrips,
      getPath: (d: any) => d.path,
      getTimestamps: (d: any) => d.timestamps,
      getColor: [170, 215, 255],
      widthMinPixels: 2.5,
      trailLength: 150,
      currentTime: (times.river % LOOP) + LOOP * 0.55,
      capRounded: true,
      fadeTrail: true,
    }),
    ...(['lbc', 'rbc'] as const).map(
      (k) =>
        new TripsLayer({
          id: `flow-${k}`,
          data: trips[k],
          getPath: (d: any) => d.path,
          getTimestamps: (d: any) => d.timestamps,
          getColor: [80, 170, 255, Math.round(110 + 145 * ratio(k))],
          widthMinPixels: 1.8 + 2.4 * ratio(k),
          trailLength: 60 + 70 * ratio(k),
          currentTime: (times[k] % LOOP) + LOOP * 0.55,
          capRounded: true,
          fadeTrail: true,
          updateTriggers: { getColor: ratio(k) },
        }),
    ),
    new ScatterplotLayer({
      id: 'dam-pulse',
      data: [UKAI],
      getPosition: (d: any) => d.lngLat,
      getRadius: 500 + pulse * 2600,
      getFillColor: [61, 139, 255, Math.round(110 * (1 - pulse))],
      updateTriggers: { getRadius: pulse, getFillColor: pulse },
    }),
    new ScatterplotLayer({
      id: 'dam',
      data: [UKAI],
      getPosition: (d: any) => d.lngLat,
      getRadius: 650,
      radiusMinPixels: 5,
      getFillColor: [255, 255, 255],
      getLineColor: [61, 139, 255],
      lineWidthMinPixels: 3,
      stroked: true,
    }),
    new TextLayer({
      id: 'labels',
      data: [
        { pos: [UKAI.lngLat[0] + 0.03, UKAI.lngLat[1] + 0.035], text: 'UKAI DAM' },
        { pos: [73.37, 21.31], text: 'Kakrapar weir' },
        { pos: [72.82, 21.21], text: 'Surat' },
      ],
      getPosition: (d: any) => d.pos,
      getText: (d: any) => d.text,
      getSize: 12,
      getColor: [255, 255, 255, 235],
      fontFamily: 'Inter, sans-serif',
      fontWeight: 600,
      getTextAnchor: 'start',
      outlineWidth: 3,
      outlineColor: [8, 12, 18, 220],
      fontSettings: { sdf: true },
    }),
  ]

  const handleHover = (info: PickingInfo) => {
    const f = info.object as ZoneFeature | undefined
    if (f?.properties?.zone_id) {
      setTip({ x: info.x, y: info.y })
      if (f.properties.zone_id !== hovered) onHover(f.properties.zone_id)
    } else if (hovered) {
      setTip(null)
      onHover(null)
    }
  }
  const handleClick = (info: PickingInfo) => {
    const f = info.object as ZoneFeature | undefined
    onSelect(f?.properties?.zone_id && f.properties.zone_id !== selected ? f.properties.zone_id : null)
  }

  const hz = hovered && tip ? zd[hovered] : null

  return (
    <div ref={wrap} className="absolute inset-0" data-lenis-prevent>
      <Map
        ref={mapRef}
        initialViewState={{ longitude: 72.6, latitude: 22.4, zoom: 6.2, pitch: 0, bearing: 0 }}
        mapStyle={SATELLITE}
        attributionControl={{ compact: true } as never}
        onLoad={() => {
          mapRef.current?.flyTo({ ...HOME, duration: 3800, essential: true, curve: 1.5 })
          setTimeout(() => setReady(true), 2400)
        }}
        style={{ position: 'absolute', inset: 0 }}
      >
        <DeckOverlay layers={layers} onHover={handleHover} onClick={handleClick} />
      </Map>

      <AnimatePresence>
        {recalculating && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass absolute left-1/2 top-4 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1.5 text-xs text-fg">
            <span className="size-3 animate-spin rounded-full border-[1.5px] border-water border-t-transparent" />Recalculating
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {hz && tip && hovered && (
          <motion.div
            key="tip"
            initial={{ opacity: 0, scale: 0.96, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0, left: tip.x + 18, top: tip.y + 18 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1], left: { duration: 0.08 }, top: { duration: 0.08 } }}
            className="glass pointer-events-none absolute z-30 w-60 rounded-2xl p-3.5 text-fg"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Zone {hovered} <span className="font-normal text-mut">· {hz.canal.toUpperCase()}</span></span>
              <ProvenanceBadge p="model" />
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div><div className="eyebrow">Demand</div><div className="mt-0.5 text-base font-semibold"><RollingNumber value={hz.demand_mcm} decimals={2} /> <span className="text-xs font-normal text-mut">MCM</span></div></div>
              <div><div className="eyebrow">Supplied</div><div className="mt-0.5 text-base font-semibold" style={{ color: `rgb(${STRESS_RGB[hz.stress].join(' ')})` }}><RollingNumber value={Math.round(hz.met * 100)} />%</div></div>
              <div><div className="eyebrow">Net need</div><div className="num mt-0.5">{hz.nir_mm.toFixed(1)} mm/day</div></div>
              <div><div className="eyebrow">Kc · {hz.kc_source === 'ndvi' ? 'NDVI' : 'calendar'}</div><div className="num mt-0.5">{hz.kc.toFixed(2)}</div></div>
            </div>
            <div className="mt-2.5 text-[11px] text-mut">{Math.round(hz.area_ha).toLocaleString('en-IN')} ha · click to {selected === hovered ? 'release' : 'select'}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
