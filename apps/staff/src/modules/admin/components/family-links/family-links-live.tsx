import { useConfirm } from '@ilera/ui'
import { useState, type FormEvent } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { useDeskLink } from '../../hooks/use-admin'
import type { Account, FamilyLink } from '../../types'
import PatientSearch from './patient-search'

// The desk links a child, or someone who can't use the app, to the family member who acts for them.
// Both people are seen in person first. The link is active at once, with no yes from the app.
const FamilyLinksLive = () => {
  const confirm = useConfirm()
  const link = useDeskLink()
  const [holder, setHolder] = useState<Account | null>(null)
  const [member, setMember] = useState<Account | null>(null)
  const [relation, setRelation] = useState('')
  const [note, setNote] = useState('')
  const [done, setDone] = useState<Array<{ holder: string; l: FamilyLink }>>([])
  const ready = holder && member && relation.trim() && note.trim()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!holder || !member) return
    const ok = await confirm({
      title: `Let ${holder.name} act for ${member.name}?`,
      body: `${holder.name} will see ${member.name}'s visits and bill, can book and pay, and can follow a stay or an ambulance. They will not see results, notes or consents. Either of them can end it later from the app.`,
      yes: 'Link them',
    })
    if (!ok) return
    link.mutate({ holderId: holder.id, memberId: member.id, relation: relation.trim(), note: note.trim() }, {
      onSuccess: (l) => { setDone([{ holder: holder.name, l }, ...done]); setHolder(null); setMember(null); setRelation(''); setNote('') },
    })
  }

  return (
    <>
      <PageHead kicker="For a child, or someone who can't use the app" title="Family links" />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel label="Link two people">
          <Title>Link two people</Title>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <PatientSearch label="Who will act for them" picked={holder} onPick={setHolder} other={member?.id} />
            <PatientSearch label="Who they act for" picked={member} onPick={setMember} other={holder?.id} />
            <label className="flex flex-col gap-1.5 text-sm font-semibold">{member ? `${member.name} is their…` : 'How they are related'}
              <input className={inputCls} placeholder="e.g. son, mother, ward" value={relation} onChange={(e) => setRelation(e.target.value)} maxLength={40} required />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">How you checked
              <input className={inputCls} placeholder="e.g. Both came to the desk, birth certificate seen" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} required />
              <span className="sub text-[13px] font-normal">Say what you saw. Do not write ID or certificate numbers here.</span>
            </label>
            {link.isError && <Note tone="alarm">{link.error.message}</Note>}
            <button type="submit" className={btn.primary} disabled={!ready || link.isPending}>{link.isPending ? 'Linking…' : 'Link them'}</button>
          </form>
        </Panel>
        <Panel label="Linked today" className="self-start">
          <Title>Linked here today</Title>
          {done.length ? (
            <ul className="flex flex-col gap-2">{done.map(({ holder: h, l }) => (
              <li key={l.id} className="rounded-2xl bg-desk p-3 text-sm"><span className="font-semibold">{h}</span> now acts for <span className="font-semibold">{l.name}</span> <span className="sub">({l.relation}, {l.hospitalNumber})</span></li>
            ))}</ul>
          ) : <p className="sub text-sm">Nothing yet. Family who both use the app can link themselves from Family in the app.</p>}
        </Panel>
      </div>
    </>
  )
}

export default FamilyLinksLive
