import { useState } from 'react'
import { useInvalidating, request } from '@/lib/api'
import type { PharmacyWindow as Window } from './use-menu-counts'

type Look = { text: string; sub: string }

const field = 'h-9 w-full rounded-lg border border-white/20 bg-white/10 px-2.5 text-[13px] text-white placeholder:text-white/50'

// The pharmacy window's hours in the pharmacist's menu, and setting them.
const PharmacyWindow = ({ window: w, look }: { window: Window | null; look: Look }) => {
  const [form, setForm] = useState<{ place: string; opens: string; closes: string; nightCover: string } | null>(null)
  const save = useInvalidating(['menu-counts'], (b: { place: string; opens: string; closes: string; nightCover: string }) =>
    request<Window>('/pharmacy/window', { method: 'PUT', body: JSON.stringify(b) }))

  if (form) return (
    <form className="flex flex-col gap-2 rounded-2xl bg-white/8 p-3" onSubmit={(e) => { e.preventDefault(); save.mutate(form, { onSuccess: () => setForm(null) }) }}>
      <label className={`flex flex-col gap-1 text-xs ${look.sub}`}>Where<input className={field} value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} placeholder="Ground floor window" /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className={`flex flex-col gap-1 text-xs ${look.sub}`}>Opens<input type="time" className={`${field} font-mono`} value={form.opens} onChange={(e) => setForm({ ...form, opens: e.target.value })} /></label>
        <label className={`flex flex-col gap-1 text-xs ${look.sub}`}>Closes<input type="time" className={`${field} font-mono`} value={form.closes} onChange={(e) => setForm({ ...form, closes: e.target.value })} /></label>
      </div>
      <label className={`flex flex-col gap-1 text-xs ${look.sub}`}>Night cover <span className="opacity-80">optional</span><input className={field} value={form.nightCover} onChange={(e) => setForm({ ...form, nightCover: e.target.value })} placeholder="e.g. Ward 2 cupboard" /></label>
      {save.isError && <p role="alert" className="text-xs text-white"><span className="font-bold">! </span>{save.error.message}</p>}
      <div className="flex gap-2">
        <button className="h-9 flex-1 rounded-lg bg-white text-[13px] font-semibold text-ink disabled:opacity-60" disabled={!form.place.trim() || !form.opens || !form.closes || save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        <button type="button" className={`h-9 rounded-lg px-3 text-[13px] ${look.text}`} onClick={() => setForm(null)}>Cancel</button>
      </div>
    </form>
  )

  const edit = () => setForm({ place: w?.place ?? '', opens: w?.opens ?? '08:00', closes: w?.closes ?? '18:00', nightCover: w?.nightCover ?? '' })
  if (!w) return (
    <div className="flex flex-col gap-1 rounded-2xl bg-white/8 p-3">
      <span className={`text-[13px] ${look.text}`}>Window hours not set</span>
      <button type="button" className={`self-start text-xs font-semibold underline ${look.sub}`} onClick={edit}>Set the hours</button>
    </div>
  )
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-white/8 p-3">
      <span className={`flex justify-between text-[13px] ${look.text}`}><span>{w.place}</span><span className="font-mono">{w.open ? 'open' : 'closed'}</span></span>
      <span className={`text-xs ${look.sub}`}>{w.open ? `Closes ${w.closes}` : `Opens ${w.opens}`}{w.nightCover ? ` · night cover: ${w.nightCover}` : ''}</span>
      <button type="button" className={`self-start text-xs font-semibold underline ${look.sub}`} onClick={edit}>Change</button>
    </div>
  )
}

export default PharmacyWindow
