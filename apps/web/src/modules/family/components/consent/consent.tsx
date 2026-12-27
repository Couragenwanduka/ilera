import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import Screen from '@/components/screen'
import { API_MODE } from '@/lib/config'
import ConsentLive from './consent-live'
import Segmented from '@/components/segmented'
import { FAMILY } from '@/lib/demo/world'

const PARTS = [
  { h: 'What happens', t: 'A small device goes under the skin below the left shoulder. She is awake but numb. About 90 minutes.' },
  { h: 'Why', t: 'Her heart is beating too slowly at times. The device keeps it steady.' },
  { h: 'The risks', t: 'Some bruising is common. Rarely: infection, or the wire moves and needs fixing.' },
  { h: 'If she says no', t: 'Medicines can help for a while, but the fainting may come back. She can change her mind at any time.' },
]

// Signed by the patient herself, on this phone, with the nurse beside her.
const ConsentDemo = () => {
  const confirm = useConfirm()
  const m = FAMILY.find((f) => f.id === 'mama')!
  const [lang, setLang] = useState<'ig' | 'en'>('en')
  const [listening, setListening] = useState(false)
  const [ticks, setTicks] = useState({ a: false, b: false })
  const [signed, setSigned] = useState(false)
  const ok = ticks.a && ticks.b

  return (
    <Screen title="Consent" back={`/family/${m.id}/stay`}
      footer={(
        <button type="button" onClick={async () => { if (!ok || await confirm({ title: 'Sign the consent?', body: 'A copy is sent to her phone.', yes: 'Sign' })) { setSigned(true) } }} disabled={!ok || signed}
          className={`h-14 w-full rounded-2xl text-base font-semibold ${signed ? 'border-[1.5px] border-indigo bg-mist text-indigo' : ok ? 'bg-indigo text-white' : 'bg-mist text-muted'}`}>
          {signed ? '✓ Signed · a copy is sent to her phone' : ok ? 'I agree, sign' : 'Tick both to sign'}
        </button>
      )}>
      <section className="flex flex-col gap-1 rounded-3xl bg-white p-5">
        <span className="text-[13px] text-muted">{m.name} · Today 16:00 · Theatre 2 · Dr Okafor</span>
        <span className="font-display text-2xl font-bold">Pacemaker fitting</span>
      </section>

      <div className="flex items-center gap-2">
        <div className="flex-1"><Segmented label="Language" value={lang} onChange={setLang} options={[['ig', 'Igbo'], ['en', 'English']]} /></div>
        <button type="button" aria-pressed={listening} onClick={() => setListening(!listening)}
          className={`h-12 flex-none rounded-2xl px-4 text-sm font-semibold ${listening ? 'bg-indigo text-white' : 'bg-white text-indigo'}`}>
          {listening ? '❚❚ Pause' : '▶ Listen'}
        </button>
      </div>

      {lang === 'en' ? (
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {PARTS.map((p, i) => (
            <li key={p.h} className="flex gap-3 rounded-3xl bg-white p-4">
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-mist text-[13px] font-bold text-indigo">{i + 1}</span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{p.h}</span>
                <span className="text-sm leading-relaxed text-muted">{p.t}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <section className="flex flex-col gap-2 rounded-3xl bg-amber p-5 text-amber-ink">
          <span className="text-[15px] font-semibold">The Igbo version is being checked</span>
          <span className="text-sm">The same four parts, translated, then checked by an Igbo-speaking nurse before any patient sees it. Until then, Nurse Funke reads it with her in Igbo.</span>
        </section>
      )}

      <button type="button" className="h-12 rounded-2xl bg-transparent font-semibold text-indigo">Ask Dr Okafor a question first</button>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0" disabled={signed}>
        <legend className="sr-only">Before signing</legend>
        {([['a', 'I understood, and my questions were answered'], ['b', 'Nurse Funke is here with me']] as const).map(([k, label]) => (
          <label key={k} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-4 text-[15px]">
            <input type="checkbox" checked={ticks[k]} onChange={() => setTicks({ ...ticks, [k]: !ticks[k] })} className="h-5 w-5 accent-indigo" />
            {label}
          </label>
        ))}
      </fieldset>
    </Screen>
  )
}

const ConsentPage = () => (API_MODE === 'live' ? <ConsentLive /> : <ConsentDemo />)

export default ConsentPage
