import { createContext, useContext, useState } from 'react'

const DEFAULT = '2026-04-15'
const Ctx = createContext<{ date: string; setDate: (d: string) => void }>({ date: DEFAULT, setDate: () => {} })

export function ReplayProvider({ children }: { children: React.ReactNode }) {
  const [date, setDate] = useState(DEFAULT)
  return <Ctx.Provider value={{ date, setDate }}>{children}</Ctx.Provider>
}
export const useReplay = () => useContext(Ctx)

export const shiftDate = (d: string, days: number) => {
  const t = new Date(d + 'T00:00:00Z')
  t.setUTCDate(t.getUTCDate() + days)
  return t.toISOString().slice(0, 10)
}
