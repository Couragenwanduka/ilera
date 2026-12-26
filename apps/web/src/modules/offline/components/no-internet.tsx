import { useState } from 'react'
import Screen from '../../components/Screen'
import Segmented from '../../components/Segmented'
import { HOSPITAL } from '../../lib/demo/world'

const SHORT = HOSPITAL.name.split(' ')[0]
// What the SMS fallback looks like on the phone. It is free to the caller.
const SMS: Array<['me' | 'us', string, string]> = [
  ['me', 'HELP', '19:02'],
  ['us', `${SHORT}: We got you. Reply a number. 1 not breathing, 2 chest pain, 3 bleeding, 4 baby, 5 other`, '19:02'],
  ['me', '4', '19:03'],
  ['us', 'Van AMB-3 is coming. Send the name of a place near you, like a church or school.', '19:03'],
  ['me', 'St Mary church abakpa, yellow house behind', '19:04'],
  ['us', 'Found it. 14 min. Nurse Funke will call you now. This is free.', '19:04'],
]
const MENU = ['Not breathing', 'Chest pain', 'Bleeding or crash', 'Baby coming', 'Other']

// The ambulance request when the phone has no data: the app falls back to SMS, or USSD on any phone.
const NoInternetPage = () => {
  const [tab, setTab] = useState<'sms' | 'ussd'>('sms')
  const [pick, setPick] = useState('2')
  const [sent, setSent] = useState(false)
  return (
    <Screen title="No internet" back="/">
      <p className="m-0 rounded-2xl bg-amber p-4 text-[15px] text-amber-ink">No internet. The app switched to SMS on its own. It works on any phone, even with one bar.</p>
      <Segmented label="How to ask for help" value={tab} onChange={setTab} options={[['sms', 'By SMS'], ['ussd', 'By USSD']]} />

      {tab === 'sms' && (
        <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Messages with the hospital">
          {SMS.map(([who, text, t], i) => (
            <li key={i} className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[15px] ${who === 'me' ? 'self-end rounded-br-sm bg-indigo text-white' : 'self-start rounded-bl-sm bg-white text-ink'}`}>
              <span className="sr-only">{who === 'me' ? 'You' : SHORT}: </span>{text}
              <span className="mt-0.5 block text-right font-mono text-[11px] opacity-70">{t}</span>
            </li>
          ))}
        </ol>
      )}

      {tab === 'ussd' && (
        <>
          <p className="m-0 text-center font-mono text-3xl font-medium">{HOSPITAL.ussd}</p>
          <section className="flex flex-col gap-3 rounded-3xl bg-ink p-5 text-white" aria-label="What the phone shows">
            {sent ? (
              <p className="m-0 text-[15px]" role="status">Sent: {MENU[Number(pick) - 1] ?? 'Other'}. A nurse will call you back on this number.</p>
            ) : (<>
              <p className="m-0 font-semibold">{HOSPITAL.name} emergency</p>
              <ol className="m-0 flex list-none flex-col gap-1 p-0 font-mono text-sm">{MENU.map((m, i) => <li key={m}>{i + 1} {m}</li>)}</ol>
              <label className="flex flex-col gap-1 text-[13px] text-white/80">Reply with a number
                <input value={pick} inputMode="numeric" maxLength={1} onChange={(e) => setPick(e.target.value.replace(/[^1-5]/g, ''))} className="h-11 rounded-lg bg-white px-3 font-mono text-lg text-ink" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="h-11 rounded-lg bg-white/10 font-semibold" onClick={() => setPick('')}>Cancel</button>
                <button type="button" disabled={!pick} className="h-11 rounded-lg bg-white font-semibold text-ink disabled:opacity-50" onClick={() => setSent(true)}>Send</button>
              </div>
            </>)}
          </section>
          <p className="m-0 text-sm text-muted">Dial it with no data and no app. The nurse gets the choice, your number and your network area, then calls you back.</p>
          {sent && <button type="button" className="font-semibold text-indigo" onClick={() => { setSent(false); setPick('2') }}>Show the menu again</button>}
        </>
      )}
    </Screen>
  )
}

export default NoInternetPage
