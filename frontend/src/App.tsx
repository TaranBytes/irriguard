import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Sidebar } from '@/components/Sidebar'
import { Overview } from '@/pages/Overview'
import { Soon } from '@/pages/Soon'
import { ReplayProvider } from '@/lib/replay'

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60_000, refetchOnWindowFocus: false } } })

function Routed() {
  const loc = useLocation()
  return (
    <AnimatePresence mode="wait">
      <motion.main key={loc.pathname} className="relative h-full flex-1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
        <Routes location={loc}>
          <Route path="/" element={<Overview />} />
          <Route path="/reservoir" element={<Soon title="Reservoir" day="Day 3" />} />
          <Route path="/demand" element={<Soon title="Crop demand" day="Day 3" />} />
          <Route path="/weather" element={<Soon title="Weather & ET" day="Day 3" />} />
          <Route path="/release" element={<Soon title="Release plan" day="Day 4" />} />
          <Route path="/scenarios" element={<Soon title="Scenarios" day="Day 4" />} />
          <Route path="/data" element={<Soon title="Data sources" day="Day 4" />} />
        </Routes>
      </motion.main>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <ReplayProvider>
      <BrowserRouter>
        <div className="flex h-full">
          <Sidebar />
          <Routed />
        </div>
      </BrowserRouter>
      </ReplayProvider>
    </QueryClientProvider>
  )
}
