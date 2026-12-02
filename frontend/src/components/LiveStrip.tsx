import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { api, type LiveStatus } from '@/lib/api'

/** Shown on Today: where the forecast comes from, how fresh it is, and a manual refresh. */
export function LiveStrip() {
  const qc = useQueryClient()
  const [msg, setMsg] = useState<string | null>(null)
  const { data } = useQuery({ queryKey: ['live-status'], queryFn: () => api<LiveStatus>('/live/status') })
  const refresh = useMutation({
    mutationFn: () => api<LiveStatus>('/live/refresh', { method: 'POST' }),
    onSuccess: (r) => {
      setMsg(r.data.ok === false ? 'No internet. Using the saved forecast.' : 'Updated just now.')
      qc.invalidateQueries()
    },
    onError: () => setMsg('Could not refresh. Using the saved forecast.'),
  })
  const age = data?.data.age_hours
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-mut">
      <span className="flex items-center gap-2 rounded-full bg-crop/10 px-3 py-1 text-crop">
        <span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-crop opacity-70" /><span className="relative size-1.5 rounded-full bg-crop" /></span>
        Live
      </span>
      <span>Real weather to today and a 10-day forecast from Open-Meteo{age != null ? `, saved ${age < 1 ? 'less than an hour' : `${Math.round(age)} h`} ago` : ''}.</span>
      <button onClick={() => refresh.mutate()} disabled={refresh.isPending} className="press flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-fg hover:bg-raised disabled:opacity-60" aria-label="Refresh the forecast">
        <RefreshCw className={`size-3.5 ${refresh.isPending ? 'animate-spin' : ''}`} />Refresh
      </button>
      {msg && <span className="text-xs text-dim">{msg}</span>}
    </div>
  )
}
