/**
 * Canal design capacities in m³/s (Gujarat NWRWS Dept + IOSR-JMCE 2014 / IJIRST 2015).
 * Left bank = Ukai Left Bank Main Canal 35.0 + Kakrapar Left Bank Main Canal 85.6.
 * Right bank = Kakrapar Right Bank Main Canal 70.2.
 * Keep in sync with backend/app/models/reservoir.py (CANAL_CAP_CUMECS).
 */
export const CAP = { lbc: 120.6, rbc: 70.2 } as const
export const CANAL_NAME = { lbc: 'Left bank canals', rbc: 'Right bank canal' } as const
export const LIVE_CAPACITY_MCM = 6730
export const DEAD_STORAGE_MCM = 684
export const GROSS_CAPACITY_MCM = 7414
