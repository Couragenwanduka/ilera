import { useConfirm } from '@ilera/ui'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { AiTag, Note, Panel, Title } from '@/components/ui'
import ClockRing from '../clock-ring'
import Moments from '../moments'
import { isLive } from '@/lib/config'
import CallInLive from './call-in-live'

const MOMENTS: Array<[string, string]> = [['14:10', 'The call'], ['14:16', 'He collapses'], ['14:25', 'Crew takes over']]
const MIN = [20, 26, 35]
const LINES: Array<[string, 'Nurse' | 'Caller', string, string]> = [
  ['0:22', 'Nurse', 'Emergency line, Obioma Specialist Hospital. This call is recorded for care. What is happening?', ''],
  ['0:27', 'Caller', 'Please, my father is holding his chest and sweating a lot.', 'Abeg, my papa dey hold im chest, e dey sweat well well.'],
  ['0:38', 'Caller', 'He is talking, but the pain goes to his left arm. It started about 20 minutes ago.', 'E dey talk, but the pain dey go im left hand. E start like twenty minutes now.'],
  ['0:52', 'Nurse', 'Send me your location. I am texting you a link now.', ''],
  ['1:20', 'Caller', 'I sent it on WhatsApp, and a picture of the gate.', 'I don send am for WhatsApp, with picture of the gate.'],
  ['3:05', 'Nurse', 'The ambulance has left. Stay with him and keep the phone close.', ''],
]
const STEPS = {
  English: ['Lay him flat on his back, on the floor.', 'Kneel. Heel of your hand in the middle of his chest, other hand on top.', 'Push down hard and fast, with the beat on your phone. Let the chest come back up.', 'Do not stop until the crew takes over. No breaths needed.'],
  Pidgin: ['Lay am flat for ground, on im back.', 'Kneel down. Put your palm for middle of im chest, the other hand on top.', 'Press am hard and fast, follow the beat for your phone. Make the chest come back up.', 'No stop until the ambulance people take over. You no need to blow mouth.'],
}
const SIDE: Array<[boolean, string, string]> = [
  [true, "Same coach on Bola's phone", 'A beat to push to, and pictures. It works with the call open.'],
  [true, 'AMB-2 told: cardiac arrest', '9 min away. The defibrillator is ready to go.'],
  [false, 'No defibrillator nearby', 'None listed within 500 m. Schools, banks and churches can list theirs in Partners.'],
  [true, 'Her brother is opening the gate', 'So the crew does not lose a minute finding the house.'],
]
const CREW: Array<[string, string]> = [['14:25:30', 'Grace Obi took over CPR'], ['14:26:10', 'Shock given'], ['14:27:40', 'Pulse back. He is breathing'], ['14:30:05', 'ECG photo sent to Dr Okafor'], ['14:31:00', 'Dr Okafor on video']]

// The emergency call, with the CPR coach. Replayed by moment in the demo.
const CallInDemo = () => {
  const confirm = useConfirm()
  const [t, setT] = useState(0)
  const [lang, setLang] = useState<'Pidgin' | 'English'>('Pidgin')
  const [breathing, setBreathing] = useState(false)
  const [ended, setEnded] = useState(false)
  const [cpr, setCpr] = useState(130)
  useEffect(() => { if (t !== 1) return; const i = window.setInterval(() => setCpr((s) => s + 1), 1000); return () => window.clearInterval(i) }, [t])
  const title = ended ? 'Call ended kindly · 6:40 · saved' : t === 1 ? 'On the line · CPR coach running' : `On the emergency line · ${['0:52', '6:02', '6:40'][t]}`

  return (
    <>
      <nav className="text-sm"><Link to="/nurse/ambulance" className="font-semibold text-accent">← Control room</Link></nav>
      <section className={`flex flex-wrap items-center gap-4 rounded-3xl p-5 text-white ${t === 1 && !ended ? 'bg-alarm' : 'bg-[#0D3B37]'}`}>
        <ClockRing mins={MIN[t]} label="min since his pain started" />
        <div className="flex flex-1 flex-col gap-1">
          <h1 className="font-display text-2xl font-bold" aria-live="polite">{title}</h1>
          <p className="text-sm opacity-85">Bola Adeyemi · 0803 ••• 7741 · daughter of Tunde Adeyemi, 71</p>
        </div>
        <Moments items={MOMENTS} at={t} onPick={setT} dark />
      </section>

      {t === 0 && (
        <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
          <Panel label="Live transcript">
            <Title right={<span className="sub text-xs">She speaks Pidgin · English first</span>}>Live transcript</Title>
            <ol className="flex flex-col gap-2.5">
              {LINES.map(([at, who, text, orig]) => (
                <li key={at} className="flex gap-3">
                  <span className="w-10 flex-none font-mono text-xs text-muted">{at}</span>
                  <span className="flex flex-col"><span className={`text-xs font-semibold ${who === 'Nurse' ? 'text-teal' : 'text-[#8A3F0E]'}`}>{who}</span><span className="text-[15px]">{text}</span>{orig && <span className="sub text-[13px] italic">"{orig}"</span>}</span>
                </li>
              ))}
            </ol>
            <div className="rounded-2xl bg-teal-soft p-4 text-[#0D3B37]">
              <p className="text-xs font-semibold">Tell her now, while the van comes</p>
              <p className="text-[15px]">Sit him up and keep him still. Loosen tight clothes. Nothing to eat. Ask someone to open the gate. If he stops breathing, tell me at once and we start CPR together.</p>
            </div>
          </Panel>
          <Panel label="Heard so far" className="self-start">
            <Title right={<AiTag>AI · CHECK IT</AiTag>}>Heard so far</Title>
            <dl className="flex flex-col gap-2 text-sm">
              {[['Problem', 'Chest pain to left arm, sweating'], ['Started', 'About 13:50, so the clock starts there'], ['His record', 'High BP · amlodipine · no allergies']].map(([k, v]) => <div key={k} className="rounded-xl bg-desk p-3"><dt className="sub text-xs font-semibold">{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <p className="rounded-xl bg-[#FBE4E2] p-3 text-sm font-semibold text-[#7A1A14]">Red · possible heart attack · AMB-2 sent 14:13</p>
            <p className="sub text-[13px]">WhatsApp pin, 20 m · gate photo · "opposite the filling station". No street number needed.</p>
          </Panel>
        </div>
      )}

      {t === 1 && (
        <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
          <Panel label="CPR coach">
            <p className="flex flex-wrap items-center gap-2 text-sm"><AiTag>AI HEARD</AiTag>"E no dey breathe!" at 14:16:02 · the coach opened by itself</p>
            <div className="flex flex-wrap items-center gap-5">
              <div className="cpr-beat flex h-36 w-36 flex-none flex-col items-center justify-center rounded-full bg-alarm text-white">
                <span className="font-display text-3xl font-bold">Push</span><span className="text-sm">110 a minute</span>
              </div>
              <div className="flex flex-1 flex-col gap-1">
                <p className="text-lg font-semibold">He is not breathing. Coach her through CPR.</p>
                <p className="sub font-mono text-sm" role="timer">CPR running {Math.floor(cpr / 60)}:{String(cpr % 60).padStart(2, '0')} · van in 9 min</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="sub text-sm">Read these out, one at a time</span>
              <div role="radiogroup" aria-label="Language" className="ml-auto flex gap-1">
                {(['Pidgin', 'English'] as const).map((l) => <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={`h-8 rounded-full px-3 text-sm font-semibold ${lang === l ? 'bg-ink text-white' : 'chip'}`}>{l}</button>)}
              </div>
            </div>
            <ol className="flex flex-col gap-2">{STEPS[lang].map((s, i) => <li key={i} className="flex gap-3 rounded-2xl bg-desk p-3 text-[15px]"><span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-accent font-semibold text-white">{i + 1}</span>{s}</li>)}</ol>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={breathing ? btn.done : btn.secondary} onClick={() => setBreathing(!breathing)}>{breathing ? '✓ Noted: breathing again, 14:19' : 'He is breathing again'}</button>
              <Link to="/nurse/messages/call" className={btn.secondary}>Bring in Dr Okafor</Link>
            </div>
          </Panel>
          <Panel label="Around the call" className="self-start">
            <ul className="flex flex-col gap-3">
              {SIDE.map(([ok, h, x]) => (
                <li key={h} className="flex gap-3"><span aria-hidden="true" className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-sm font-bold ${ok ? 'bg-safe text-[#1E6B43]' : 'bg-[#FCE9DC] text-[#8A3F0E]'}`}>{ok ? '✓' : '!'}</span>
                  <span className="flex flex-col"><span className="font-semibold">{h}</span><span className="sub text-[13px]">{x}</span></span></li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      {t === 2 && (
        <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <Panel label="From the crew, live">
            <Title>From the crew, live</Title>
            <ol className="flex flex-col gap-2">{CREW.map(([at, x]) => <li key={at} className="flex gap-3 text-[15px]"><span className="w-20 flex-none font-mono text-xs text-muted">{at}</span>{x}</li>)}</ol>
          </Panel>
          <Panel label="Before you end the call">
            <Title>Before you end the call, tell her</Title>
            <p className="rounded-2xl bg-teal-soft p-4 text-lg text-[#0D3B37]">"Bola, you kept him going for 9 minutes. The crew has him now."</p>
            <p className="sub text-sm">Call saved to the job: 6:40, in Pidgin and English. Bola rides in front with Chidi. Her brother Femi gets the family link.</p>
            <button type="button" className={ended ? btn.done : btn.primary} onClick={async () => { if (ended || await confirm({ title: 'End the call?', body: 'Bola can call back any time.', yes: 'End the call', tone: 'alarm' })) { setEnded(!ended) } }}>{ended ? '✓ Ended · Bola can call back any time' : 'End the call kindly'}</button>
            {ended && <Link to="/nurse/ambulance/look-back" className={btn.secondary}>Look back on this job</Link>}
          </Panel>
        </div>
      )}
      <Note tone="safe">This is free. Nobody asks the family for money before the van comes.</Note>
    </>
  )
}

const CallInPage = () => (isLive ? <CallInLive /> : <CallInDemo />)

export default CallInPage
