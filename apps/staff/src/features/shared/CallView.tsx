import { Adire, useConfirm } from '@ilera/ui'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../../components/icons'
import { Avatar, Panel, Switch, Title } from '../../components/ui'
import { btn, inputCls } from '../../components/styles'
import { useStaff } from '../../lib/session'

// The call screen's pattern matches the menu colour of whoever is signed in.
const ADIRE = { Doctor: '#2B3690', Nurse: '#14504A', Pharmacist: '#4E2346', Admin: '#23263E', Crew: '#2C3A52' } as const

export type CallSetup = {
  who: string; short: string; ini: string; kind: 'doctor' | 'nurse' | 'pharmacy'; where: string; meIni: string
  about: string; aboutSub: string; agreed: string; note: string; patientFirst: string; back: string
  invite: { ini: string; name: string }
}

// A private staff call about one patient. Demo only: no real call is made.
const CallView = ({ c }: { c: CallSetup }) => {
  const confirm = useConfirm()
  const role = useStaff()?.role ?? 'Doctor'
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(true)
  const [share, setShare] = useState(false)
  const [voice, setVoice] = useState(false)
  const [save, setSave] = useState(true)
  const [invited, setInvited] = useState(false)
  const [ended, setEnded] = useState(false)
  const [secs, setSecs] = useState(161)
  const [note, setNote] = useState(c.note)

  useEffect(() => {
    if (ended) return
    const t = window.setInterval(() => setSecs((s) => s + 1), 1000)
    return () => window.clearInterval(t)
  }, [ended])

  const camOn = cam && !voice
  const round = (on: boolean) => `flex h-12 w-12 items-center justify-center rounded-full ${on ? 'bg-white text-accent' : 'bg-white/15 text-white'}`
  const mmss = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`

  if (ended) {
    return (
      <Panel label="Call ended" className="max-w-xl">
        <h1 className="font-display text-2xl font-bold">Call ended · {mmss}</h1>
        <p className="text-[15px]">{save ? `The note was added to ${c.patientFirst}'s record, with the time and both names.` : `The note stays in your chat with ${c.who} only.`}</p>
        <Link to={c.back} className={btn.primary}>Back to messages</Link>
      </Panel>
    )
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
      <section aria-label="Call" className="relative flex min-h-[520px] flex-col overflow-hidden rounded-3xl bg-accent-deep text-white">
        <Adire color={ADIRE[role]} opacity={0.5} />
        <header className="relative flex flex-wrap items-start justify-between gap-2 p-5">
          <div><p className="text-sm text-white/75">{c.where}</p><p className="font-display text-2xl font-bold">{c.who}</p><p className="text-[13px] text-white/75">Private · staff only · not recorded</p></div>
          <p className="rounded-full bg-white/12 px-3 py-1 text-sm"><span className="font-mono">{mmss}</span> · {voice ? 'Voice only · less data' : share ? 'Video · you are sharing' : 'Video'}</p>
        </header>
        {share ? (
          <div className="relative m-auto flex w-[min(90%,440px)] flex-col gap-2 rounded-2xl bg-white p-5 text-ink">
            <p className="sub text-xs font-semibold">You are sharing</p>
            <p className="font-semibold">{c.about}</p>
            <p className="text-sm">{c.aboutSub}</p>
            <p className="sub text-xs">Only the part you choose is shared. Contact details stay hidden.</p>
          </div>
        ) : (
          <div className="relative m-auto flex flex-col items-center gap-3">
            <span className="rounded-full ring-4 ring-kola/70"><Avatar ini={c.ini} kind={c.kind} size={104} /></span>
            <p className="text-white/85">{c.short} is talking</p>
          </div>
        )}
        {!voice && <p className="absolute top-24 right-5 flex h-24 w-36 items-center justify-center rounded-2xl border-2 border-white/20 bg-black/25 text-[13px]">{camOn ? `You · ${c.meIni}` : 'You · camera off'}</p>}
        <div className="relative m-5 flex flex-wrap items-center justify-center gap-3">
          <button type="button" aria-pressed={mic} aria-label={mic ? 'Microphone on' : 'Microphone off'} className={round(mic)} onClick={() => setMic(!mic)}><Icon name={mic ? 'mic' : 'micOff'} /></button>
          <button type="button" aria-pressed={camOn} aria-label={camOn ? 'Camera on' : 'Camera off'} className={round(camOn)} onClick={() => { setCam(!cam); setVoice(false) }}><Icon name={camOn ? 'cam' : 'camOff'} /></button>
          <button type="button" aria-pressed={share} aria-label={share ? 'Stop sharing' : 'Share a record on screen'} className={round(share)} onClick={() => setShare(!share)}><Icon name="share" /></button>
          <button type="button" aria-pressed={voice} className="h-12 rounded-full bg-white/15 px-4 text-sm font-semibold" onClick={() => setVoice(!voice)}>{voice ? 'Back to video' : 'Voice only'}</button>
          <button type="button" className="h-12 rounded-full bg-alarm px-6 font-semibold" onClick={async () => { if (await confirm({ title: 'End the call?', yes: 'End call', tone: 'alarm' })) { setEnded(true) } }}>End call</button>
        </div>
      </section>

      <div className="flex flex-col gap-5">
        <Panel label="This call is about">
          <Title>This call is about</Title>
          <p className="font-semibold">{c.about}</p>
          <p className="text-sm">{c.aboutSub}</p>
          <p className="sub mt-1 text-xs font-semibold">Agreed on the call</p>
          <p className="rounded-xl bg-safe px-3 py-2 text-sm text-[#1E4D33]">{c.agreed}</p>
        </Panel>
        <Panel label="Call note">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Call note
            <textarea rows={3} className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <Switch on={save} onChange={setSave} label={`Add the note to ${c.patientFirst}’s record`} hint={save ? 'Saved when the call ends, with the time and both names' : 'The note stays in this chat only'} />
        </Panel>
        <Panel label="Add someone">
          <Title>Add someone</Title>
          <div className="flex items-center gap-3"><Avatar ini={c.invite.ini} kind="doctor" size={34} /><span className="flex-1 text-sm font-semibold">{c.invite.name}</span>
            <button type="button" className={invited ? btn.done + ' h-9! text-sm' : btn.small} onClick={async () => { if (invited || await confirm({ title: 'Invite them to the call?', yes: 'Invite' })) { setInvited(!invited) } }}>{invited ? '✓ Invited' : 'Invite'}</button></div>
        </Panel>
      </div>
    </div>
  )
}

export default CallView
