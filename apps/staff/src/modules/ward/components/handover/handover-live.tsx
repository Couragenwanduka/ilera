import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { PageHead, Panel, Pill, Title } from '@/components/ui'
import { lagosTime } from '@/lib/format'
import { useHandover, useWriteHandover } from '../../hooks/use-ward'
import { useWardPick } from '../../hooks/use-ward-pick'
import type { HandoverNote, HandoverPatient } from '../../types'
import TasksPanel from '../tasks-panel'
import WardSelect from '../ward-select'

const Row = ({ p }: { p: HandoverPatient }) => {
  const write = useWriteHandover()
  const [draft, setDraft] = useState<HandoverNote | null>(null)
  const field = (k: keyof HandoverNote, label: string) => draft
    ? <textarea aria-label={`${label}, ${p.patient.name}`} rows={2} className={inputCls} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
    : p[k] ?? <span className="sub">—</span>
  return (
    <tr className="border-t border-rule align-top">
      <th scope="row" className="px-3 py-3 text-left">
        <span className="block font-semibold">{p.patient.name}</span>
        <span className="sub block text-xs font-normal">{p.bed}</span>
        {p.lastNews2 != null && <span className="mt-1 block"><Pill tone={p.lastNews2 >= 5 ? 'alarm' : p.lastNews2 >= 3 ? 'kola' : 'muted'}>NEWS2 {p.lastNews2}{p.lastObsAt ? ` · ${lagosTime(p.lastObsAt)}` : ''}</Pill></span>}
      </th>
      <td className="px-3 py-3">{field('about', "What's happening")}</td>
      <td className="px-3 py-3">{field('changed', 'What changed today')}</td>
      <td className="px-3 py-3 font-semibold text-[#8A3F0E]">{field('watch', 'Watch for')}</td>
      <td className="px-3 py-3">
        {draft ? (
          <span className="flex flex-col gap-1.5">
            <button type="button" className={btn.small} disabled={write.isPending || !draft.about.trim()} onClick={() => write.mutate({ admissionId: p.admissionId, ...draft }, { onSuccess: () => setDraft(null) })}>Save</button>
            <button type="button" className={btn.small} onClick={() => setDraft(null)}>Cancel</button>
            {write.isError && <span role="alert" className="text-xs text-alarm">! {write.error.message}</span>}
          </span>
        ) : (
          <span className="flex flex-col gap-1">
            <button type="button" className={btn.small} onClick={() => setDraft({ about: p.about ?? '', changed: p.changed ?? '', watch: p.watch ?? '' })}>Write</button>
            {p.writtenAt && <span className="sub text-[11px]">{p.writtenBy} · {lagosTime(p.writtenAt)}</span>}
          </span>
        )}
      </td>
    </tr>
  )
}

// Each patient's latest handover note and NEWS2, and the ward's tasks.
const HandoverLive = () => {
  const { wards, id, setId } = useWardPick()
  const handover = useHandover(id)
  if (wards.isPending) return <Loading label="Loading wards" />
  if (wards.isError) return <ErrorCard title="We could not load the wards." body={wards.error.message} />
  const ward = wards.data.find((w) => w.id === id)

  return (
    <>
      <PageHead kicker="Notes for the next shift" title="Handover" right={<WardSelect wards={wards.data} id={id} onChange={setId} />} />
      <div className="grid gap-5 xl:grid-cols-[300px_1fr]">
        <TasksPanel wardId={id} />
        <Panel label={`Handover for ${ward?.name ?? 'the ward'}`}>
          <Title>Handover for {ward?.name}{handover.data ? ` · ${handover.data.length} patients` : ''}</Title>
          {handover.isPending && <Loading label="Loading handover" />}
          {handover.isError && <ErrorCard title="We could not load the handover." body={handover.error.message} />}
          {handover.data && (handover.data.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead><tr className="sub bg-desk/70 text-left text-xs">{['Patient', "What's happening", 'What changed today', 'Watch for', ''].map((h, i) => <th key={i} scope="col" className="px-3 py-2.5 font-semibold">{h}</th>)}</tr></thead>
                <tbody>{handover.data.map((p) => <Row key={p.admissionId} p={p} />)}</tbody>
              </table>
            </div>
          ) : <p className="sub text-sm">Nobody is on this ward.</p>)}
          <p className="sub text-[13px]">The next nurse reads these from this page. Each save keeps who wrote it and when.</p>
        </Panel>
      </div>
    </>
  )
}

export default HandoverLive
