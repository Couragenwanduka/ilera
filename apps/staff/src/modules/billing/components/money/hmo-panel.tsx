import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, Panel, Pill, Title } from '@/components/ui'
import { useHmos, useSaveHmo } from '../../hooks/use-billing'
import { CHARGE_KIND } from '../../lib/format'
import type { ChargeKind, Hmo } from '../../types'

const KINDS = Object.keys(CHARGE_KIND) as ChargeKind[]

const Edit = ({ hmo, done }: { hmo: Hmo | null; done: () => void }) => {
  const save = useSaveHmo()
  const [name, setName] = useState(hmo?.name ?? '')
  const [active, setActive] = useState(hmo?.active ?? true)
  const [cover, setCover] = useState<Record<string, string>>(Object.fromEntries(KINDS.map((k) => [k, hmo?.cover[k] != null ? String(hmo.cover[k]) : ''])))
  const bad = KINDS.some((k) => cover[k] !== '' && !(Number(cover[k]) >= 0 && Number(cover[k]) <= 100 && Number.isInteger(Number(cover[k]))))
  return (
    <form className="flex flex-col gap-3 rounded-xl bg-desk p-3" onSubmit={(e) => {
      e.preventDefault()
      save.mutate({ id: hmo?.id, name: name.trim(), active, cover: Object.fromEntries(KINDS.filter((k) => cover[k] !== '').map((k) => [k, Number(cover[k])])) }, { onSuccess: done })
    }}>
      <label className="flex flex-col gap-1 text-sm font-semibold">Name<input className={inputCls} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></label>
      <fieldset className="m-0 grid grid-cols-2 gap-2 border-0 p-0 sm:grid-cols-3">
        <legend className="mb-1 text-sm font-semibold">Share the scheme pays (%)</legend>
        {KINDS.map((k) => (
          <label key={k} className="flex flex-col gap-1 text-[13px]">{CHARGE_KIND[k]}
            <input inputMode="numeric" className={inputCls} placeholder="0" value={cover[k]} onChange={(e) => setCover({ ...cover, [k]: e.target.value })} />
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-accent" checked={active} onChange={(e) => setActive(e.target.checked)} />In use</label>
      {bad && <Note tone="kola">Each share is a whole number from 0 to 100.</Note>}
      {save.isError && <Note tone="alarm">{save.error.message}</Note>}
      <div className="flex gap-2">
        <button className={btn.small} disabled={!name.trim() || bad || save.isPending}>Save</button>
        <button type="button" className={btn.small} onClick={done}>Cancel</button>
      </div>
    </form>
  )
}

/** The admin adds each HMO or NHIA scheme and the share it pays per kind of service. */
const HmoPanel = () => {
  const hmos = useHmos()
  const [editing, setEditing] = useState<string | null>(null)
  return (
    <Panel label="HMO and NHIA schemes">
      <Title right={editing === null && <button type="button" className={btn.small} onClick={() => setEditing('new')}>Add a scheme</button>}>HMO and NHIA</Title>
      {editing === 'new' && <Edit hmo={null} done={() => setEditing(null)} />}
      {hmos.isPending ? <p className="sub text-sm">Loading…</p> : hmos.isError ? <Note tone="alarm">{hmos.error.message}</Note> : hmos.data.length === 0 ? (
        <p className="sub text-sm">No schemes yet. Add each one with the share it pays; until then patients pay their whole bill.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-rule">
          {hmos.data.map((h) => editing === h.id ? <li key={h.id} className="py-2"><Edit hmo={h} done={() => setEditing(null)} /></li> : (
            <li key={h.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
              <span className="flex flex-1 flex-col">
                <span className="font-semibold">{h.name}</span>
                <span className="sub text-[13px]">{KINDS.filter((k) => h.cover[k]).map((k) => `${CHARGE_KIND[k]} ${h.cover[k]}%`).join(' · ') || 'Pays nothing yet'}</span>
              </span>
              {!h.active && <Pill tone="muted">Off</Pill>}
              <button type="button" className={btn.small} onClick={() => setEditing(h.id)}>Edit</button>
            </li>
          ))}
        </ul>
      )}
      <p className="sub text-[13px]">A change applies to lines added after it. Lines already on bills keep the split they were made with.</p>
    </Panel>
  )
}

export default HmoPanel
