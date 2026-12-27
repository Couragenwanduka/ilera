import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Avatar, Check, Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { CLINICS, PATIENTS, REFERRALS, type Referral } from '@/lib/demo/data'
import { isLive } from '@/lib/config'
import ReferralsLive from './referrals-live'

const COLUMNS: Array<{ key: Referral['stage']; label: string; hint: string }> = [
  { key: 'sent', label: 'Sent', hint: 'Waiting for them to say yes' },
  { key: 'accepted', label: 'Accepted', hint: 'They will book a time' },
  { key: 'booked', label: 'Booked', hint: 'Patient has a date' },
  { key: 'seen', label: 'Seen', hint: 'Letter back to you' },
]

const ReferralsDemo = () => {
  const confirm = useConfirm()
  const [items, setItems] = useState(REFERRALS)
  const [reminded, setReminded] = useState(false)
  const [form, setForm] = useState<null | { who: string; clinic: string; why: string; urgent: boolean }>(null)
  const [read, setRead] = useState(false)

  const add = () => {
    if (!form) return
    const p = PATIENTS.find((x) => x.id === form.who)!
    setItems([{ id: `new-${Date.now()}`, ini: p.ini, name: p.name, clinic: form.clinic, why: form.why || p.concern, when: 'Sent just now', urgent: form.urgent, stage: 'sent' }, ...items])
    setForm(null)
  }

  return (
    <>
      <PageHead kicker="Patients you sent to other clinics" title="Referrals"
        right={<button type="button" className={btn.primary} aria-expanded={!!form} onClick={() => setForm(form ? null : { who: 'chiamaka', clinic: CLINICS[0], why: '', urgent: false })}>Refer a patient</button>} />

      {form && (
        <Panel label="Refer a patient">
          <Title>Refer a patient</Title>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">Patient
              <select className={inputCls} value={form.who} onChange={(e) => setForm({ ...form, who: e.target.value })}>{PATIENTS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">To
              <select className={inputCls} value={form.clinic} onChange={(e) => setForm({ ...form, clinic: e.target.value })}>{CLINICS.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Why, in a line
              <input className={inputCls} value={form.why} onChange={(e) => setForm({ ...form, why: e.target.value })} placeholder="e.g. kidney function going down" />
            </label>
          </div>
          <Check on={form.urgent} onChange={(urgent) => setForm({ ...form, urgent })} label="Urgent" sub="They are asked to answer today" />
          <div className="flex gap-2"><button type="button" className={btn.primary} onClick={async () => { if (await confirm({ title: 'Send this referral?', body: 'The clinic gets it now.', yes: 'Send referral' })) { add() } }}>Send referral</button><button type="button" className={btn.secondary} onClick={() => setForm(null)}>Cancel</button></div>
          <p className="sub text-[13px]">The clinic sees the record. The patient gets a text when they say yes.</p>
        </Panel>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <div className="panel flex items-baseline gap-2 px-4 py-3"><span className="font-display text-2xl font-bold">4 days</span><span className="sub text-sm">usual time from sent to booked</span></div>
        <div className="panel flex flex-1 flex-wrap items-center gap-3 bg-[#FCE9DC] px-4 py-3">
          <p className="flex-1 text-[15px] text-[#6B300A]">Halima's referral has waited 2 days.</p>
          <button type="button" className={reminded ? btn.done : btn.small} onClick={async () => { if (reminded || await confirm({ title: 'Remind the kidney clinic?', body: 'They get a message about this referral.', yes: 'Remind' })) { setReminded(!reminded) } }}>{reminded ? '✓ Kidney clinic reminded' : 'Remind the kidney clinic'}</button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((c) => {
          const list = items.filter((i) => i.stage === c.key)
          return (
            <section key={c.key} aria-label={c.label} className="flex flex-col gap-2.5 rounded-3xl bg-mist/50 p-3">
              <p className="flex items-center gap-2 px-1"><span className="font-semibold">{c.label}</span><span className="chip rounded-full px-2 text-xs font-semibold">{list.length}</span></p>
              <p className="sub px-1 text-xs">{c.hint}</p>
              {list.map((r) => (
                <article key={r.id} className="panel flex flex-col gap-2 p-3.5">
                  <div className="flex items-center gap-2"><Avatar ini={r.ini} size={30} /><span className="flex-1 font-semibold">{r.name}</span>{r.urgent && <Pill tone="alarm">Urgent</Pill>}</div>
                  <p className="text-sm font-semibold text-indigo">{r.clinic}</p>
                  <p className="text-sm">{r.why}</p>
                  <p className="sub text-xs">{r.when}</p>
                  {r.stage === 'seen' && <button type="button" className={read ? btn.done + ' h-9! text-sm' : btn.small} onClick={() => setRead(true)}>{read ? '✓ Read' : 'Read it'}</button>}
                </article>
              ))}
            </section>
          )
        })}
      </div>
      {read && <Note>Letter from the kidney clinic: keep Ngozi on her current medicine and check her kidneys again in 3 months.</Note>}
    </>
  )
}

const ReferralsPage = () => (isLive ? <ReferralsLive /> : <ReferralsDemo />)

export default ReferralsPage
