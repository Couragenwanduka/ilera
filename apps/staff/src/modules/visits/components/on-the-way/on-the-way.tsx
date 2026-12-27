import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { AiTag, Note, Option, PageHead, Panel, Pill } from '@/components/ui'
import type { Tone } from '@/lib/demo/data'
import { isLive } from '@/lib/config'
import OnTheWayLive from './on-the-way-live'

type Kind = 'ok' | 'late' | 'silent' | 'online' | 'later'
const TAG: Record<Kind, [string, Tone]> = { ok: ['On time', 'safe'], late: ['About 20 min late', 'kola'], silent: ['Not sharing · no reply', 'alarm'], online: ['Online visit', 'indigo'], later: ['Sharing from 11:30', 'muted'] }
type Row = { id: string; time: string; name: string; how: string; eta: string; k: Kind; what: string; first: string; opts: Array<[string, string, string]> }
const ROWS: Row[] = [
  { id: 'danjuma', time: '11:45', name: 'Danjuma Audu', how: 'Dr Nwachukwu · did not turn on sharing · SMS sent 10:45', eta: '—', k: 'silent', what: 'No reply to "Are you on the way? Reply 1 yes, 2 move my visit."', first: 'him', opts: [['call', 'Call him', 'His phone: 0803 ••• 63'], ['online', 'Offer online at 11:45', 'Video or voice'], ['move', 'Move him to 15:00', 'Free at 15:00']] },
  { id: 'aisha', time: '12:00', name: 'Aisha Bello', how: 'Online visit, no travel', eta: '—', k: 'online', what: 'Joins from her phone. The waiting room opens at 11:55.', first: '', opts: [] },
  { id: 'grace', time: '12:30', name: 'Grace Eze', how: 'Sharing since 10:30', eta: '40 min', k: 'ok', what: 'About 40 min away. She will be here near 12:00, in good time.', first: '', opts: [] },
  { id: 'uche', time: '13:00', name: 'Uche Okoro', how: 'Sharing since 11:00 · coming from Nsukka', eta: '2 h', k: 'late', what: 'About 2 hours away. Likely here at 13:20, 20 min late.', first: 'Uche', opts: [['online', 'Online at 13:00', 'He joins from where he is'], ['move', 'Come at 13:30', 'Fatima Sani goes first at 13:00'], ['keep', 'Keep 13:00', 'Dr Okafor waits; the rest run 20 min late']] },
  { id: 'fatima', time: '13:30', name: 'Fatima Sani', how: 'Said yes to sharing', eta: '—', k: 'later', what: 'Sharing starts 2 hours before her visit, at 11:30.', first: '', opts: [] },
]
const MSG: Record<string, string | null> = {
  'uche:online': 'Dr Okafor can see you online at 13:00, so you need not rush. Reply 1 for online, 2 to keep coming in.',
  'uche:move': 'Traffic looks heavy. Your visit can move to 13:30, no extra cost. Reply 1 to move, 2 to keep 13:00.',
  'uche:keep': 'No problem, we are holding 13:00 for you. Travel safe.',
  'danjuma:call': null,
  'danjuma:online': "Can't make it in? Dr Nwachukwu can see you online at 11:45. Reply 1 for online, 2 to move to 15:00.",
  'danjuma:move': 'Your visit can move to 15:00 today, no extra cost. Reply 1 to move.',
}

// Patients coming today. Only "time away" is shown, never a map or where anyone is.
const OnTheWayDemo = () => {
  const confirm = useConfirm()
  const [sel, setSel] = useState('uche')
  const [opt, setOpt] = useState<Record<string, string>>({})
  const [sent, setSent] = useState<Record<string, boolean>>({})
  const r = ROWS.find((x) => x.id === sel)!
  const key = `${r.id}:${opt[r.id]}`
  const msg = opt[r.id] ? MSG[key] : null

  return (
    <>
      <PageHead kicker="Heart clinic · the rest of today · now 11:20" title="On the way" right={<span className="chip self-center rounded-full px-3 py-1 text-sm">Time away only, never where they are</span>} />
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-3">
          <ul className="flex flex-col gap-2">
            {ROWS.map((x) => (
              <li key={x.id}>
                <button type="button" aria-pressed={sel === x.id} onClick={() => setSel(x.id)} className={`panel flex w-full items-center gap-3 p-4 text-left ${sel === x.id ? 'ring-2 ring-accent' : ''}`}>
                  <span className="w-12 font-mono text-sm">{x.time}</span>
                  <span className="flex flex-1 flex-col"><span className="font-semibold">{x.name}</span><span className="sub text-[13px]">{x.how}</span></span>
                  <span className="font-mono text-sm">{x.eta}</span>
                  <Pill tone={sent[`${x.id}:${opt[x.id]}`] ? 'safe' : TAG[x.k][1]}>{sent[`${x.id}:${opt[x.id]}`] ? 'Message sent' : TAG[x.k][0]}</Pill>
                </button>
              </li>
            ))}
          </ul>
          <Note>Sharing is the patient's choice, on the visit day only. It ends at check-in and is deleted the same day.</Note>
        </div>
        <Panel label={r.name} className="self-start">
          <p className="sub text-sm"><span className="font-mono">{r.time}</span></p>
          <p className="font-display text-2xl font-bold">{r.name}</p>
          <p className="text-[15px]">{r.what}</p>
          {(r.k === 'late' || r.k === 'ok') && <p className="sub flex items-center gap-2 text-[13px]"><AiTag>AI GUESS</AiTag>From time away and today's traffic. Updates every 5 min.</p>}
          {r.opts.length > 0 && (
            <>
              <p className="text-[15px] font-semibold">Offer {r.first}</p>
              <div role="radiogroup" aria-label={`Offer ${r.first}`} className="flex flex-col gap-2">
                {r.opts.map(([k, label, sub]) => <Option key={k} on={opt[r.id] === k} onClick={() => setOpt({ ...opt, [r.id]: k })} title={label} sub={sub} />)}
              </div>
            </>
          )}
          {msg && (
            <>
              <p className="sub text-xs font-semibold">They get this, by SMS and in the app</p>
              <p className="rounded-2xl bg-desk p-3.5 text-[15px]">{msg}</p>
              <button type="button" className={sent[key] ? btn.done : btn.primary} onClick={async () => { if (sent[key] || await confirm({ title: 'Send this message?', body: 'The patient gets it by SMS.', yes: 'Send' })) { setSent({ ...sent, [key]: !sent[key] }) } }}>{sent[key] ? '✓ Sent 11:21' : 'Send'}</button>
            </>
          )}
          {opt[r.id] === 'call' && <button type="button" className={sent[key] ? btn.done : btn.primary} onClick={async () => { if (sent[key] || await confirm({ title: 'Call him now?', yes: 'Call' })) { setSent({ ...sent, [key]: !sent[key] }) } }}>{sent[key] ? '✓ Called · he is on the way, 15 min' : 'Call Danjuma'}</button>}
        </Panel>
      </div>
    </>
  )
}

const OnTheWayPage = () => (isLive ? <OnTheWayLive /> : <OnTheWayDemo />)

export default OnTheWayPage
