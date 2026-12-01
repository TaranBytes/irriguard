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
import { ProvenanceBadge } from './ProvenanceBadge'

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
    { id: 'bg', type: 'background', paint: { 'background-color': '#050a10' } },
    { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -0.35, 'raster-brightness-max': 0.62, 'raster-contrast': 0.1 } },
  ],
}

const STRESS_RGB: Record<Stress, [number, number, number]> = {
  low: [94, 224, 160],
  moderate: [246, 184, 75],
  high: [255, 107, 107],
}

type ZoneFeature = { properties: { zone_id: string; name: string }; geometry: { coordinates: number[][][] } }

function DeckOverlay({ layers, onHover }: { layers: Layer[]; onHover: (i: PickingInfo) => void }) {
  const overlay = useControl(() => new MapboxOverlay({ interleaved: false }))
  overlay.setProps({ layers, onHover })
  return null
}

/** Build looping "water particles" along a path, for the flow animation. */
function makeTrips(path: [number, number][], copies: number, loop: number) {
  const d: number[] = [0]
  for (let i = 1; i < path.length; i++) {
    const [x1, y1] = path[i - 1]
    const [x2, y2] = path[i]
    d.push(d[i - 1] + Math.hypot(x2 - x1, y2 - y1))
  }
  const total = d[d.length - 1]
  return Array.from({ length: copies }, (_, k) => ({
    path,
    timestamps: d.map((v) => (v / total) * loop * 0.55 + (k * loop) / copies),
  }))
}

const LOOP = 1000

export function CommandMap({ zoneData, onZone }: { zoneData?: Record<string, ZoneDecision>; onZone?: (id: string | null) => void }) {
  const zd = zoneData ?? {}
  const mapRef = useRef<MapRef>(null)
  const [zones, setZones] = useState<ZoneFeature[]>([])
  const [t, setT] = useState(0)
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    fetch('/api/geo/zones').then((r) => r.json()).then((g) => setZones(g.data.features))
  }, [])

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      setT(((now - start) / 8) % (LOOP * 2))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const trips = useMemo(() => CANALS.flatMap((c) => makeTrips(c.path, 6, LOOP)), [])
  const riverTrips = useMemo(() => makeTrips(TAPI_RIVER, 5, LOOP), [])

  const pulse = (t % 300) / 300

  const layers: Layer[] = [
    new GeoJsonLayer<any>({
      id: 'zones',
      data: zones as never,
      extruded: true,
      wireframe: false,
      pickable: true,
      opacity: 1,
      getElevation: (f: any) => (ready ? zd[f.properties.zone_id]?.demand_mcm ?? 0.5 : 0) * 450,
      getFillColor: (f: any) => {
        const s: Stress = zd[f.properties.zone_id]?.stress ?? 'low'
        const a = hover?.id === f.properties.zone_id ? 140 : 62
        return [...STRESS_RGB[s], a]
      },
      getLineColor: (f: any) => [...STRESS_RGB[(zd[f.properties.zone_id]?.stress ?? 'low') as Stress], 230],
      lineWidthMinPixels: 1.2,
      material: { ambient: 0.6, diffuse: 0.5, shininess: 20 },
      transitions: { getElevation: { duration: 1800, easing: (x: number) => 1 - Math.pow(1 - x, 4) }, getFillColor: 250 },
      updateTriggers: { getFillColor: [hover?.id, zoneData], getElevation: [ready, zoneData], getLineColor: zoneData },
    }),
    new PathLayer({
      id: 'river-glow',
      data: [{ path: TAPI_RIVER }],
      getPath: (d: { path: [number, number][] }) => d.path,
      getColor: [60, 200, 240, 50],
      getWidth: 900,
      widthMinPixels: 6,
      capRounded: true,
      jointRounded: true,
    }),
    new PathLayer({
      id: 'canal-base',
      data: CANALS,
      getPath: (d: (typeof CANALS)[number]) => d.path,
      getColor: [60, 200, 240, 90],
      getWidth: 160,
      widthMinPixels: 2,
      capRounded: true,
      jointRounded: true,
    }),
    new TripsLayer({
      id: 'river-flow',
      data: riverTrips,
      getPath: (d: { path: [number, number][] }) => d.path,
      getTimestamps: (d: { timestamps: number[] }) => d.timestamps,
      getColor: [150, 230, 255],
      widthMinPixels: 3,
      trailLength: 140,
      currentTime: t % LOOP + LOOP * 0.55,
      capRounded: true,
      jointRounded: true,
      fadeTrail: true,
    }),
    new TripsLayer({
      id: 'canal-flow',
      data: trips,
      getPath: (d: { path: [number, number][] }) => d.path,
      getTimestamps: (d: { timestamps: number[] }) => d.timestamps,
      getColor: [60, 200, 240],
      widthMinPixels: 3.5,
      trailLength: 90,
      currentTime: t % LOOP + LOOP * 0.55,
      capRounded: true,
      jointRounded: true,
      fadeTrail: true,
    }),
    new ScatterplotLayer({
      id: 'dam-pulse',
      data: [UKAI],
      getPosition: (d: typeof UKAI) => d.lngLat,
      getRadius: 600 + pulse * 3200,
      getFillColor: [60, 200, 240, Math.round(120 * (1 - pulse))],
      stroked: false,
      updateTriggers: { getRadius: pulse, getFillColor: pulse },
    }),
    new ScatterplotLayer({
      id: 'dam',
      data: [UKAI],
      getPosition: (d: typeof UKAI) => d.lngLat,
      getRadius: 700,
      radiusMinPixels: 6,
      getFillColor: [232, 241, 248],
      getLineColor: [60, 200, 240],
      lineWidthMinPixels: 3,
      stroked: true,
    }),
    new TextLayer({
      id: 'labels',
      data: [
        { pos: [UKAI.lngLat[0] + 0.03, UKAI.lngLat[1] + 0.035], text: 'UKAI DAM' },
        { pos: [73.36, 21.31], text: 'Kakrapar weir' },
        { pos: [72.82, 21.21], text: 'Surat' },
      ],
      getPosition: (d: { pos: [number, number] }) => d.pos,
      getText: (d: { text: string }) => d.text,
      getSize: 12,
      getColor: [232, 241, 248, 230],
      fontFamily: 'Geist, sans-serif',
      fontWeight: 600,
      getTextAnchor: 'start',
      outlineWidth: 3,
      outlineColor: [5, 10, 16, 220],
      fontSettings: { sdf: true },
    }),
  ]

  const onHover = (info: PickingInfo) => {
    const f = info.object as ZoneFeature | undefined
    if (f?.properties?.zone_id) {
      setHover({ id: f.properties.zone_id, x: info.x, y: info.y })
      onZone?.(f.properties.zone_id)
    } else if (hover) {
      setHover(null)
      onZone?.(null)
    }
  }

  const hz = hover ? zd[hover.id] : null

  return (
    <div className="absolute inset-0">
      <Map
        ref={mapRef}
        initialViewState={{ longitude: 72.6, latitude: 22.4, zoom: 6.2, pitch: 0, bearing: 0 }}
        mapStyle={SATELLITE}
        attributionControl={true}
        onLoad={() => {
          mapRef.current?.flyTo({ center: [73.24, 21.2], zoom: 9.35, pitch: 50, bearing: -14, duration: 4200, essential: true, curve: 1.5, padding: { left: 380, right: 340, top: 130, bottom: 220 } })
          setTimeout(() => setReady(true), 2600)
        }}
        style={{ position: 'absolute', inset: 0 }}
      >
        <DeckOverlay layers={layers} onHover={onHover} />
      </Map>
      {/* vignette so floating panels stay readable */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgb(5_10_16/0.75)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink-950/90 to-transparent" />
      <AnimatePresence>
        {hover && hz && (
          <motion.div
            key={hover.id}
            initial={{ opacity: 0, scale: 0.94, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="glass pointer-events-none absolute z-30 w-56 rounded-xl p-3"
            style={{ left: hover.x + 16, top: hover.y + 16 }}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Zone {hover.id} <span className="font-normal text-mut">· {hz.canal.toUpperCase()}</span></span>
              <ProvenanceBadge p="model" />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div><div className="eyebrow">Demand</div><div className="num text-base">{hz.demand_mcm.toFixed(2)} <span className="text-mut text-xs">MCM/d</span></div></div>
              <div><div className="eyebrow">Supplied</div><div className="num text-base" style={{ color: `rgb(${STRESS_RGB[hz.stress].join(' ')})` }}>{Math.round(hz.met * 100)}%</div></div>
              <div><div className="eyebrow">Crop ET</div><div className="num">{hz.etc_mm.toFixed(1)} mm</div></div>
              <div><div className="eyebrow">Kc</div><div className="num">{hz.kc.toFixed(2)}</div></div>
            </div>
            <div className="mt-2 text-[11px] text-mut">{Math.round(hz.area_ha).toLocaleString('en-IN')} ha · prototype boundary</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
