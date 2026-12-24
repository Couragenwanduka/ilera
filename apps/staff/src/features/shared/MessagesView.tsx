import { useConfirm } from '@ilera/ui'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../../components/icons'
import { btn, inputCls } from '../../components/styles'
import { Avatar, PageHead, Panel, Title } from '../../components/ui'
import type { Person, Thread } from '../../lib/demo/data'

export type Msg = { from: 'them' | 'me'; text: string; at: string }
export type MessagesSetup = {
  kicker: string
  team: Thread[]
  patients?: Thread[]
  seed: Record<string, Msg[]>
  /** A flag shown above a thread's first message, e.g. an allergy clash. */
  banner?: Record<string, ReactNode>
  /** A card after a thread's messages, e.g. "Change the prescription too?". */
  card?: Record<string, ReactNode>
  /** "About" a patient, shown under the thread's name. */
  about?: Record<string, { name: string; to: string }>
  directory: Person[]
  callTo: string
}
const KINDS: Array<[Person['kind'], string]> = [['doctor', 'Doctors'], ['nurse', 'Nurses'], ['pharmacy', 'Pharmacy']]
const now = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(new Date())

// Messages for any staff member: threads, a conversation, and who is free to call.
const MessagesView = ({ m }: { m: MessagesSetup }) => {
  const confirm = useConfirm()
  const [list, setList] = useState<'team' | 'patients'>('team')
  const [open, setOpen] = useState(m.team[0].id)
  const [threads, setThreads] = useState<Record<string, Msg[]>>(m.seed)
  const [draft, setDraft] = useState('')
  const [dir, setDir] = useState<Person['kind']>('doctor')
  const [call, setCall] = useState<null | { who: string; ini: string; kind: Thread['kind']; video: boolean }>(null)
  const all = [...m.team, ...(m.patients ?? [])]
  const t = all.find((x) => x.id === open)!
  const msgs = threads[open] ?? []

  const send = () => {
    if (!draft.trim()) return
    setThreads({ ...threads, [open]: [...msgs, { from: 'me', text: draft.trim(), at: now() }] })
    setDraft('')
  }

  return (
    <>
      <PageHead kicker={m.kicker} title="Messages" />
      {call && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-accent-deep p-3 pl-4 text-white">
          <Avatar ini={call.ini} kind={call.kind} size={36} />
          <span className="flex flex-1 flex-col"><span className="font-semibold">Calling {call.who}…</span><span className="text-[13px] text-white/75">{call.video ? 'Video call · uses more data' : 'Voice call · works on weak signal'}</span></span>
          <Link to={m.callTo} className="h-10 rounded-xl bg-white px-4 leading-10 font-semibold text-accent">Open call</Link>
          <button type="button" className="h-10 rounded-xl bg-alarm px-4 font-semibold" onClick={async () => { if (await confirm({ title: 'End the call?', yes: 'End call', tone: 'alarm' })) { setCall(null) } }}>End call</button>
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-[290px_1fr] 2xl:grid-cols-[300px_1fr_280px]">
        <Panel label="Conversations" className="p-3!">
          {m.patients && (
            <div role="tablist" aria-label="Conversations" className="grid grid-cols-2 gap-1 rounded-xl bg-desk p-1">
              {(['team', 'patients'] as const).map((k) => <button key={k} role="tab" type="button" aria-selected={list === k} onClick={() => setList(k)} className={`h-9 rounded-lg text-sm font-semibold ${list === k ? 'bg-white text-ink shadow-sm' : 'sub'}`}>{k === 'team' ? 'Team' : 'Patients'}</button>)}
            </div>
          )}
          <ul className="flex flex-col">
            {(list === 'team' || !m.patients ? m.team : m.patients).map((x) => (
              <li key={x.id}>
                <button type="button" aria-current={x.id === open} onClick={() => setOpen(x.id)} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left ${x.id === open ? 'bg-[#EEF0FB]' : ''}`}>
                  <Avatar ini={x.ini} kind={x.kind} size={36} />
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
            <span className="flex flex-1 flex-col"><span className="font-semibold">{t.name}</span><span className="sub text-[13px]">{t.role}{m.about?.[open] && <> · About <Link to={m.about[open].to} className="font-semibold text-accent">{m.about[open].name}</Link></>}</span></span>
            {t.kind !== 'patient' && <>
              <button type="button" className={btn.small} aria-label={`Voice call ${t.name}`} onClick={() => setCall({ who: t.name, ini: t.ini, kind: t.kind, video: false })}><Icon name="phone" size={16} /></button>
              <button type="button" className={btn.small} aria-label={`Video call ${t.name}`} onClick={() => setCall({ who: t.name, ini: t.ini, kind: t.kind, video: true })}><Icon name="cam" size={16} /></button>
            </>}
          </div>
          <ol className="flex flex-1 flex-col gap-3">
            {msgs.map((x, i) => (
              <li key={i} className={`flex max-w-[85%] flex-col gap-1.5 ${x.from === 'me' ? 'self-end items-end' : ''}`}>
                {i === 0 && m.banner?.[open]}
                <p className={`rounded-2xl px-3.5 py-2.5 text-[15px] ${x.from === 'me' ? 'bg-accent text-white' : 'bg-desk text-ink'}`}>{x.text}</p>
                <span className="sub font-mono text-[11px]">{x.at}</span>
              </li>
            ))}
            {m.card?.[open] && <li className="self-end">{m.card[open]}</li>}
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
            {m.directory.filter((d) => d.kind === dir).map((d) => (
              <li key={d.name} className="flex items-center gap-2.5 py-1.5">
                <Avatar ini={d.ini} kind={d.kind} size={32} />
                <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-sm font-semibold">{d.name}</span>
                  <span className="sub flex items-center gap-1.5 text-xs"><span className={`h-2 w-2 flex-none rounded-full ${d.free ? 'bg-[#2E8B57]' : 'bg-[#A3A8BD]'}`} />{d.status} · {d.where}</span></span>
                <button type="button" aria-label={`Voice call ${d.name}`} className="rounded-lg p-1.5 text-accent hover:bg-desk" onClick={() => setCall({ who: d.name, ini: d.ini, kind: d.kind, video: false })}><Icon name="phone" size={16} /></button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  )
}

export default MessagesView
