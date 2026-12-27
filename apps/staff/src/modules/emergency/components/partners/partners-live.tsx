import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState, type FormEvent } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { lagosDay, lagosTime } from '@/lib/format'
import { useAddPartner, useNewPartnerCode, usePartnerOn, usePartners } from '../../hooks/use-er'

const linkFor = (code: string) => `${window.location.origin}/er?code=${encodeURIComponent(code)}`

// Services that bring people in (FRSC, police, fire) and the no-sign-in link each one uses.
const PartnersLive = () => {
  const confirm = useConfirm()
  const p = usePartners()
  const add = useAddPartner()
  const code = useNewPartnerCode()
  const on = usePartnerOn()
  const [f, setF] = useState({ name: '', kind: '' })
  const [copied, setCopied] = useState<string | null>(null)
  if (p.isPending) return <Loading label="Loading partners" />
  if (p.isError) return <ErrorCard title="We could not load partners." body={p.error.message} />
  const d = p.data
  const copy = async (c: string) => { try { await navigator.clipboard.writeText(linkFor(c)); setCopied(c) } catch { setCopied(null) } }
  const submit = (e: FormEvent) => { e.preventDefault(); add.mutate({ name: f.name.trim(), kind: f.kind.trim() }, { onSuccess: () => setF({ name: '', kind: '' }) }) }
  const err = add.error ?? code.error ?? on.error

  return (
    <>
      <PageHead kicker="Services that bring people in, and how they reach us" title="Emergency partners" />
      {err && <Note tone="alarm">{err.message}</Note>}
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Partners" className="overflow-hidden p-0!">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead><tr className="sub bg-desk/70 text-left text-xs">{['Partner', 'This month', 'Link', ''].map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {d.partners.map((x) => (
                    <tr key={x.id} className={`border-t border-rule ${x.active ? '' : 'opacity-60'}`}>
                      <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{x.name}</span><span className="sub text-xs font-normal">{x.kind}</span></th>
                      <td className="px-4 py-3 font-mono">{x.thisMonth}</td>
                      <td className="px-4 py-3">{x.active ? <button type="button" className={btn.small} onClick={() => copy(x.code)}>{copied === x.code ? '✓ Copied' : 'Copy link'}</button> : <Pill>Off</Pill>}</td>
                      <td className="px-4 py-3"><span className="flex justify-end gap-1.5">
                        {x.active && <button type="button" className={btn.small} disabled={code.isPending} onClick={async () => { if (await confirm({ title: `New link for ${x.name}?`, body: 'The old link stops working at once.', yes: 'New link' })) code.mutate(x.id) }}>New link</button>}
                        <button type="button" className={btn.small} disabled={on.isPending} onClick={async () => { if (!x.active || await confirm({ title: `Turn off ${x.name}?`, body: 'Their link stops working. They can still call the emergency line.', yes: 'Turn off', tone: 'alarm' })) on.mutate({ id: x.id, on: !x.active }) }}>{x.active ? 'Turn off' : 'Turn on'}</button>
                      </span></td>
                    </tr>
                  ))}
                  {!d.partners.length && <tr><td colSpan={4} className="sub px-4 py-8 text-center">No partners yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel label="Add a partner">
            <Title>Add a partner</Title>
            <form onSubmit={submit} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input aria-label="Name" placeholder="e.g. FRSC, Enugu sector" className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={120} />
              <input aria-label="What they do" placeholder="e.g. Road crashes" className={inputCls} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} required maxLength={120} />
              <button type="submit" className={btn.small} disabled={add.isPending}>Add</button>
            </form>
          </Panel>
        </div>
        <div className="flex flex-col gap-5">
          <Panel label="Recent notices">
            <Title>Recent notices</Title>
            {d.recent.length ? <ul className="flex flex-col gap-2 text-sm">{d.recent.map((n) => (
              <li key={n.id} className="flex flex-col rounded-xl bg-desk p-3">
                <span className="font-semibold">{n.partner} · {n.what.toLowerCase().replace('_', ' ')}</span>
                <span>{n.reds} red · {n.ambers} amber · {n.greens} green · about {n.etaMinutes} min</span>
                <span className="sub text-xs">{lagosDay(n.sentAt)} {lagosTime(n.sentAt)}{n.seenBy ? ` · seen by ${n.seenBy}` : ' · not seen yet'}</span>
              </li>
            ))}</ul> : <p className="sub text-sm">None yet.</p>}
          </Panel>
          <Panel label="Our emergency line">
            <p className="text-sm">Partners see this number on their link: <span className="font-mono font-semibold">{d.erLine ?? 'not set'}</span></p>
            {!d.erLine && <Note tone="kola">Set ER_LINE on the server so partners can call.</Note>}
            <p className="sub text-[13px]">{d.listedWith112 ? 'Listed with 112.' : 'Not listed with 112 yet. Change it in Alerts and speakers.'}</p>
          </Panel>
        </div>
      </div>
    </>
  )
}

export default PartnersLive
