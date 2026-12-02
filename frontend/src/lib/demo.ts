/** Fixed map geometry for the Ukai command area (schematic, not surveyed). */
export const UKAI = {
  name: 'Ukai Reservoir',
  river: 'Tapi',
  lngLat: [73.5897, 21.2536] as [number, number],
  liveCapacityMcm: 6730, // Gujarat NWRWS: live storage (7,414 gross − 684 dead)
}

/** Schematic river and canal lines [lng, lat]. Not surveyed alignments. */
export const TAPI_RIVER: [number, number][] = [
  [73.75, 21.31], [73.66, 21.27], [73.5897, 21.2536], [73.5, 21.262], [73.42, 21.275], [73.36, 21.283],
  [73.26, 21.262], [73.16, 21.245], [73.05, 21.232], [72.95, 21.215], [72.86, 21.195], [72.8, 21.17], [72.72, 21.12], [72.64, 21.09],
]
export const CANALS: { id: string; name: string; path: [number, number][] }[] = [
  {
    id: 'lbc', name: 'Left bank canal (schematic)',
    path: [[73.36, 21.283], [73.33, 21.24], [73.28, 21.18], [73.2, 21.12], [73.1, 21.07], [73.0, 21.02], [72.93, 20.97]],
  },
  {
    id: 'rbc', name: 'Right bank canal (schematic)',
    path: [[73.36, 21.283], [73.32, 21.32], [73.24, 21.355], [73.14, 21.38], [73.04, 21.39], [72.96, 21.4]],
  },
]
