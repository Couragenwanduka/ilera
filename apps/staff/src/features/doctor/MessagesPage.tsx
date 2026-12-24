import { useState } from 'react'
import { Link } from 'react-router'
import Icon from '../../components/icons'
import { Avatar, PageHead, Panel, Title } from '../../components/ui'
import { btn, inputCls } from '../../components/styles'
import { DIRECTORY, PATIENT_THREADS, TEAM_THREADS, type Person } from '../../lib/demo/data'

type Msg = { from: 'them' | 'me'; text: string; at: string }
const SANI: Msg[] = [{ from: 'them', at: '11:26', text: "RX-3390 for Bola is on hold. Amoxicillin is a penicillin and his record says he's allergic to penicillin. What would you like instead?" }, { from: 'me', at: '11:29', text: 'Thanks for catching it. Switch to azithromycin 500 mg, once a day for 3 days.' }]
const OTHER: Record<string, Msg[]> = {
  funke: [{ from: 'them', at: '10:47', text: 'Kelechi is here, chest tightness. Vitals done, ECG on the way. Can you see him before 11:00?' }],
  bello: [{ from: 'them', at: 'Mon', text: 'Accepted Emeka for rehab. First session Thursday.' }],
  lab: [{ from: 'them', at: 'Mon', text: "Halima's sample needs a repeat. It clotted on the way." }],
  'p-chiamaka': [{ from: 'them', at: '09:12', text: 'Can I take the pill at night instead?' }],
  'p-aisha': [{ from: 'them', at: 'Yesterday', text: 'I typed my home blood pressure. 128/84, pulse 96.' }],
}
const KINDS: Array<[Person['kind'], string]> = [['doctor', 'Doctors'], ['nurse', 'Nurses'], ['pharmacy', 'Pharmacy']]
const now = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(new Date())

const MessagesPage = () => {
  const [list, setList] = useState<'team' | 'patients'>('team')
  const [open, setOpen] = useState('sani')
  const [threads, setThreads] = useState<Record<string, Msg[]>>({ sani: SANI, ...OTHER })
  const [draft, setDraft] = useState('')
  const [changed, setChanged] = useState(false)
  const [dir, setDir] = useState<Person['kind']>('doctor')
  const [call, setCall] = useState<null | { who: string; ini: string; video: boolean }>(null)
  const all = [...TEAM_THREADS, ...PATIENT_THREADS]
  const t = all.find((x) => x.id === open)!
  const msgs = threads[open] ?? []

  const send = () => {
    if (!draft.trim()) return
    setThreads({ ...threads, [open]: [...msgs, { from: 'me', text: draft.trim(), at: now() }] })
    setDraft('')
  }

  return (
    <>
      <PageHead kicker="Your team and your patients" title="Messages" />
      {call && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-indigo-deep p-3 pl-4 text-white">
          <Avatar ini={call.ini} kind="pharmacy" size={36} />
          <span className="flex flex-1 flex-col"><span className="font-semibold">Calling {call.who}…</span><span className="text-[13px] text-[#C9D2F5]">{call.video ? 'Video call · uses more data' : 'Voice call · works on weak signal'}</span></span>
          <Link to="/messages/call" className="h-10 rounded-xl bg-white px-4 leading-10 font-semibold text-indigo">Open call</Link>
          <button type="button" className="h-10 rounded-xl bg-alarm px-4 font-semibold" onClick={() => setCall(null)}>End call</button>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-[290px_1fr] 2xl:grid-cols-[300px_1fr_280px]">
        <Panel label="Conversations" className="p-3!">
          <div role="tablist" aria-label="Conversations" className="grid grid-cols-2 gap-1 rounded-xl bg-desk p-1">
            {(['team', 'patients'] as const).map((k) => <button key={k} role="tab" type="button" aria-selected={list === k} onClick={() => setList(k)} className={`h-9 rounded-lg text-sm font-semibold ${list === k ? 'bg-white text-ink shadow-sm' : 'sub'}`}>{k === 'team' ? 'Team' : 'Patients'}</button>)}
          </div>
          <ul className="flex flex-col">
            {(list === 'team' ? TEAM_THREADS : PATIENT_THREADS).map((x) => (
              <li key={x.id}>
                <button type="button" aria-current={x.id === open} onClick={() => setOpen(x.id)} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left ${x.id === open ? 'bg-[#EEF0FB]' : ''}`}>
                  <Avatar ini={x.ini} kind={x.id === 'sani' ? 'pharmacy' : x.id === 'funke' ? 'nurse' : x.id.startsWith('p-') ? 'patient' : 'doctor'} size={36} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex justify-between gap-2 text-sm"><span className="truncate font-semibold text-ink">{x.name}</span><span className="sub font-mono text-xs">{x.at}</span></span>
                    <span className="sub truncate text-[13px]">{x.preview}</span>
                  </span>
                  {x.unread && <span className="h-2 w-2 flex-none rounded-full bg-kola"><span className="sr-only">New</span></span>}
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel label={`Conversation with ${t.name}`} className="min-h-[520px]">
          <div className="flex items-center gap-3 border-b border-rule pb-3">
            <span className="flex flex-1 flex-col"><span className="font-semibold">{t.name}</span><span className="sub text-[13px]">{t.role}{open === 'sani' && <> · About <Link to="/patients/bola" className="font-semibold text-indigo">Bola Adeyemi</Link></>}</span></span>
            {!t.id.startsWith('p-') && <>
              <button type="button" className={btn.small} aria-label={`Voice call ${t.name}`} onClick={() => setCall({ who: t.name, ini: t.ini, video: false })}><Icon name="phone" size={16} /></button>
              <button type="button" className={btn.small} aria-label={`Video call ${t.name}`} onClick={() => setCall({ who: t.name, ini: t.ini, video: true })}><Icon name="cam" size={16} /></button>
            </>}
          </div>
          <ol className="flex flex-1 flex-col gap-3">
            {msgs.map((m, i) => (
              <li key={i} className={`flex max-w-[85%] flex-col gap-1.5 ${m.from === 'me' ? 'self-end items-end' : ''}`}>
                {open === 'sani' && i === 0 && <p className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#FBE4E2] px-3 py-1.5 text-[13px] text-[#7A1A14]"><span className="font-bold">!</span><span className="font-semibold">Allergy clash</span>· Amoxicillin 500 mg · <span className="font-mono">RX-3390</span></p>}
                <p className={`rounded-2xl px-3.5 py-2.5 text-[15px] ${m.from === 'me' ? 'bg-indigo text-white' : 'bg-desk text-ink'}`}>{m.text}</p>
                <span className="sub font-mono text-[11px]">{m.at}</span>
              </li>
            ))}
            {open === 'sani' && (
              <li className="flex flex-col gap-2 self-end rounded-2xl border-[1.5px] border-indigo/30 p-3.5">
                <p className="text-sm font-semibold">Change the prescription too?</p>
                <p className="text-sm"><span className="line-through opacity-60">Amoxicillin 500 mg</span> → <span className="font-semibold">Azithromycin 500 mg</span>, once a day, 3 days</p>
                <button type="button" className={changed ? btn.done + ' h-10! text-sm' : btn.primary + ' h-10! text-sm'} onClick={() => setChanged(!changed)}>{changed ? '✓ Changed · Sani can prepare it now' : 'Change prescription'}</button>
              </li>
            )}
          </ol>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send() }}>
            <input aria-label="Message" className={inputCls} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Message ${t.name}`} />
            <button className={btn.primary} disabled={!draft.trim()}>Send</button>
          </form>
        </Panel>

        <Panel label="Who is free" className="lg:col-start-1 lg:row-start-2 2xl:col-start-3 2xl:row-start-1">
          <Title>Who is free</Title>
          <div role="tablist" aria-label="Staff" className="flex flex-wrap gap-1">
            {KINDS.map(([k, label]) => <button key={k} role="tab" type="button" aria-selected={dir === k} onClick={() => setDir(k)} className={`h-8 rounded-full px-3 text-[13px] font-semibold ${dir === k ? 'bg-ink text-white' : 'chip'}`}>{label}</button>)}
          </div>
          <ul className="flex flex-col gap-1">
            {DIRECTORY.filter((d) => d.kind === dir).map((d) => (
              <li key={d.name} className="flex items-center gap-2.5 py-1.5">
                <Avatar ini={d.ini} kind={d.kind} size={32} />
                <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-sm font-semibold">{d.name}</span>
                  <span className="sub flex items-center gap-1.5 text-xs"><span className={`h-2 w-2 flex-none rounded-full ${d.free ? 'bg-[#2E8B57]' : 'bg-[#A3A8BD]'}`} />{d.status} · {d.where}</span></span>
                <button type="button" aria-label={`Voice call ${d.name}`} className="rounded-lg p-1.5 text-indigo hover:bg-desk" onClick={() => setCall({ who: d.name, ini: d.ini, video: false })}><Icon name="phone" size={16} /></button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  )
}

export default MessagesPage
