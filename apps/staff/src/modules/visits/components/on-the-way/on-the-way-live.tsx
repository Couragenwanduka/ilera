import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, Option, PageHead, Panel, Pill } from '@/components/ui'
import { lagosTime } from '@/lib/format'
import { useMessagePerson } from '@/modules/messages'
import { useStaff } from '@/lib/session'
import { useOnTheWay } from '../../hooks/use-visits'
import type { Coming } from '../../types'

type Tone = 'safe' | 'kola' | 'alarm' | 'muted' | 'indigo'

const mins = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`)

const tag = (c: Coming): [string, Tone] => {
  if (c.arrived) return ['Here', 'safe']
  if (c.reply === 'CANT') return ["Can't come", 'alarm']
  if (c.reply && c.lateBy) return [`About ${mins(c.lateBy)} late`, 'kola']
  if (c.reply) return ['On time', 'safe']
  return ['Has not said', 'muted']
}

const said = (c: Coming) => {
  if (c.arrived) return 'Checked in.'
  if (c.reply === 'CANT') return `Said they can't come${c.updatedAt ? `, at ${lagosTime(c.updatedAt)}` : ''}.`
  if (c.reply && c.expectedAt) return `Said about ${mins(c.minutesAway ?? 0)} away at ${lagosTime(c.updatedAt!)}, so near ${lagosTime(c.expectedAt)}.`
  return 'Nothing yet. They can tell us in the app on the visit day.'
}

const offers = (c: Coming): Array<[string, string, string]> => {
  const t = c.time.slice(0, 5)
  if (c.arrived) return []
  if (c.reply === 'CANT') return [['new', 'Offer a new time', 'They reply and the desk books it'], ['online', 'Offer an online visit', 'If a video visit would do']]
  if (c.reply && c.lateBy) return [
    ['hold', 'We are holding your visit', 'Fine if they are only a little late'],
    ['later', 'Offer a later time today', 'They reply and the desk moves it'],
    ['online', 'Offer an online visit', 'So they need not rush'],
  ]
  if (!c.reply) return [['ask', 'Ask if they are coming', `For the ${t} visit`]]
  return []
}

const text = (k: string, c: Coming, doctor: string) => {
  const t = c.time.slice(0, 5)
  return ({
    ask: `Are you still coming for your visit with ${doctor} at ${t} today? You can tell us in the app under "On the way", or reply here.`,
    hold: `Thanks for letting us know. We are holding your ${t} visit with ${doctor}. Travel safe.`,
    later: `Thanks for letting us know. Would a later time today suit you better than ${t}? Reply here and we will move it for you.`,
    online: `Would you like to see ${doctor} online instead of coming in? Reply here and we will send you the link.`,
    new: `Sorry you can't make it today. Reply here and we will find you a new time with ${doctor}.`,
  } as Record<string, string>)[k] ?? ''
}

const Detail = ({ c, canMessage }: { c: Coming; canMessage: boolean }) => {
  const doctor = c.doctor
  const send = useMessagePerson()
  const [opt, setOpt] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const list = canMessage ? offers(c) : []
  const pick = (k: string) => { setOpt(k); setMsg(text(k, c, doctor)); send.reset() }
  return (
    <Panel label={c.patient} className="self-start">
      <p className="sub text-sm"><span className="font-mono">{c.time.slice(0, 5)}</span> · <span className="font-mono">{c.hospitalNumber}</span> · {c.doctor}</p>
      <p className="font-display text-2xl font-bold">{c.patient}</p>
      <p className="text-[15px]">{said(c)}</p>
      {c.reply && !c.arrived && <p className="sub text-[13px]">Their own guess, not tracked. We never see where they are.</p>}
      {!canMessage && !c.arrived && (c.reply === 'CANT' || c.lateBy || !c.reply) && <p className="sub text-[13px]">Only {c.doctor} can message them. Tell the doctor, or let the desk call.</p>}
      {list.length > 0 && (
        <>
          <p className="text-[15px] font-semibold">Send a message</p>
          <div role="radiogroup" aria-label="Message" className="flex flex-col gap-2">
            {list.map(([k, title, sub]) => <Option key={k} on={opt === k} onClick={() => pick(k)} title={title} sub={sub} />)}
          </div>
        </>
      )}
      {opt && (
        <>
          <label className="flex flex-col gap-1 text-xs font-semibold">They get this in the app's messages
            <textarea className={`${inputCls} min-h-24 py-2 text-[15px] font-normal`} value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={1000} />
          </label>
          {send.isError && <Note tone="alarm">{send.error.message}</Note>}
          <button type="button" className={send.isSuccess ? btn.done : btn.primary} disabled={!msg.trim() || send.isPending || send.isSuccess}
            onClick={() => send.mutate({ userId: c.patientId, text: msg.trim() })}>{send.isSuccess ? '✓ Sent' : send.isPending ? 'Sending…' : 'Send'}</button>
        </>
      )}
    </Panel>
  )
}

// The doctor's patients still to come today, and what each said. Time away only, never where they are.
const OnTheWayLive = () => {
  const staff = useStaff()
  const list = useOnTheWay()
  const [sel, setSel] = useState<string | null>(null)
  if (list.isPending) return <Loading label="Loading today" />
  if (list.isError) return <ErrorCard title="We could not load today's visits." body={list.error.message} />
  const rows = list.data
  const cur = rows.find((r) => r.appointmentId === sel) ?? rows.find((r) => !r.arrived) ?? rows[0]
  const isDoctor = staff?.role === 'Doctor'
  return (
    <>
      <PageHead kicker={isDoctor ? 'Your patients, the rest of today' : 'Everyone still to come today'} title="On the way" right={<span className="chip self-center rounded-full px-3 py-1 text-sm">Time away only, never where they are</span>} />
      {rows.length ? (
        <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
              {rows.map((c) => {
                const [label, tone] = tag(c)
                return (
                  <li key={c.appointmentId}>
                    <button type="button" aria-pressed={cur?.appointmentId === c.appointmentId} onClick={() => setSel(c.appointmentId)} className={`panel flex w-full items-center gap-3 p-4 text-left ${cur?.appointmentId === c.appointmentId ? 'ring-2 ring-accent' : ''}`}>
                      <span className="w-12 font-mono text-sm">{c.time.slice(0, 5)}</span>
                      <span className="flex flex-1 flex-col"><span className="font-semibold">{c.patient}</span><span className="sub text-[13px]">{isDoctor ? '' : `${c.doctor} · `}{c.reply && !c.arrived && c.minutesAway != null ? `${mins(c.minutesAway)} away at ${lagosTime(c.updatedAt!)}` : c.hospitalNumber}</span></span>
                      <Pill tone={tone}>{label}</Pill>
                    </button>
                  </li>
                )
              })}
            </ul>
            <Note>Patients choose to tell us, on the visit day only. What they say is deleted after the day.</Note>
          </div>
          {cur && <Detail key={cur.appointmentId} c={cur} canMessage={isDoctor} />}
        </div>
      ) : <Note>No more visits today.</Note>}
    </>
  )
}

export default OnTheWayLive
