import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { Navbar } from '@/components/Navbar'
import { Story } from '@/pages/Story'
import { Console } from '@/pages/Console'
import { Reservoir } from '@/pages/Reservoir'
import { Demand } from '@/pages/Demand'
import { Release } from '@/pages/Release'
import { Scenarios } from '@/pages/Scenarios'
import { Data } from '@/pages/Data'
import { Guide } from '@/pages/Guide'
import { ReplayProvider } from '@/lib/replay'
import { ThemeProvider } from '@/lib/theme'
import { scrollTop, startSmoothScroll } from '@/lib/smoothScroll'

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60_000, refetchOnWindowFocus: false } } })

function Routed() {
  const loc = useLocation()
  useEffect(() => { startSmoothScroll() }, [])
  useEffect(() => { scrollTop() }, [loc.pathname])
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.main key={loc.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}>
        <Routes location={loc}>
          <Route path="/" element={<Story />} />
          <Route path="/console" element={<Console />} />
          <Route path="/reservoir" element={<Reservoir />} />
          <Route path="/demand" element={<Demand />} />
          <Route path="/release" element={<Release />} />
          <Route path="/scenarios" element={<Scenarios />} />
          <Route path="/data" element={<Data />} />
          <Route path="/guide" element={<Guide />} />
        </Routes>
      </motion.main>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        <ReplayProvider>
          <BrowserRouter>
            <Navbar />
            <Routed />
          </BrowserRouter>
        </ReplayProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
