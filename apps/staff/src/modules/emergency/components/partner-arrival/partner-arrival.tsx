import { Logo } from '@ilera/ui'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ER_LINE, HOSPITAL, PARTNER_CODES } from '@/lib/demo/data'
import { isLive } from '@/lib/config'
import ArrivalLive from './partner-arrival-live'

const WHAT = ['Road crash', 'Fall', 'Fire', 'Assault']
const LEVELS: Array<[string, string]> = [['Red · life at risk', 'bg-[#B3261E] text-white'], ['Amber · hurt, talking', 'bg-[#FFF3E8] text-[#8A5200]'], ['Green · can walk', 'bg-[#E3F2E9] text-[#1E6B42]']]
const ETA = ['10 min', '25 min', '45 min']
const TEL = `tel:${ER_LINE.replace(/\s/g, '')}`
const chip = (on: boolean) => `h-10 rounded-xl px-3 text-[13px] font-semibold ${on ? 'bg-[#15172A] text-white' : 'bg-white text-ink'}`

// The page a partner (FRSC, police, fire) opens from their link, on any phone, with no app.
// It never asks who is paying: emergency care is never held for money.
const ArrivalDemo = () => {
  const [params] = useSearchParams()
  const code = params.get('code') ?? 'RS-14'
  const unit = PARTNER_CODES[code]
  const [what, setWhat] = useState('Road crash')
  const [lv, setLv] = useState([0, 1])
  const [eta, setEta] = useState('25 min')
  const [sent, setSent] = useState(false)
  const reds = lv.filter((x) => x === 0).length

  return (
    <div className="flex min-h-full justify-center bg-[#E9EBF3]">
      <main className="flex min-h-screen w-full max-w-[440px] flex-col gap-4 bg-[#F5F6FA] p-4 pb-8">
        <header className="flex items-center gap-2.5"><Logo /><span className="sub ml-auto text-right text-xs">{HOSPITAL}<br />Emergency</span></header>
        <section>
          <h1 className="font-display text-[28px] leading-tight font-bold">Bringing someone in</h1>
          {unit ? (<><p className="font-semibold">{unit}</p><p className="sub text-sm">Partner code checked · no app needed</p></>)
            : <p className="mt-2 rounded-xl bg-[#FFF3E8] p-3 text-sm text-[#8A5200]" role="alert">This link's code isn't one we know. Call the emergency team on <a href={TEL} className="font-semibold underline">{ER_LINE}</a> and they will take it by phone.</p>}
        </section>

        {unit && !sent && (<>
          <fieldset className="flex flex-col gap-2"><legend className="mb-2 text-sm font-semibold">What happened</legend>
            <div className="flex flex-wrap gap-2">{WHAT.map((w) => <button key={w} type="button" aria-pressed={what === w} className={chip(what === w)} onClick={() => setWhat(w)}>{w}</button>)}</div>
          </fieldset>
          <div className="flex items-center justify-between rounded-2xl bg-white p-3">
            <span id="count" className="text-sm font-semibold">How many people</span>
            <div className="flex items-center gap-3" role="group" aria-labelledby="count">
              <button type="button" aria-label="One fewer" disabled={lv.length <= 1} className="h-10 w-10 rounded-xl bg-[#F5F6FA] text-lg disabled:opacity-40" onClick={() => setLv(lv.slice(0, -1))}>−</button>
              <span className="w-6 text-center font-mono text-xl" aria-live="polite">{lv.length}</span>
              <button type="button" aria-label="One more" disabled={lv.length >= 4} className="h-10 w-10 rounded-xl bg-[#F5F6FA] text-lg disabled:opacity-40" onClick={() => setLv([...lv, 1])}>+</button>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold">How bad, for each person. Tap to change.</p>
            {lv.map((l, i) => <button key={i} type="button" className={`flex h-12 items-center justify-between rounded-xl px-4 text-sm ${LEVELS[l][1]}`} onClick={() => setLv(lv.map((x, j) => (j === i ? (x + 1) % 3 : x)))}><span>Person {i + 1}</span><span className="font-semibold">{LEVELS[l][0]}</span></button>)}
          </div>
          <fieldset><legend className="mb-2 text-sm font-semibold">How far away</legend>
            <div className="flex gap-2">{ETA.map((e) => <button key={e} type="button" aria-pressed={eta === e} className={`flex-1 ${chip(eta === e)}`} onClick={() => setEta(e)}>{e}</button>)}</div>
          </fieldset>
        </>)}

        {unit && sent && (
          <section className="flex flex-col gap-2 rounded-2xl bg-[#E3F2E9] p-4 text-[#1E6B42]" role="status">
            <p className="text-lg font-bold">✓ The emergency team has it</p>
            <p className="text-[15px] text-ink">Nurse Funke saw it at 14:02. {reds ? 'Resus is being cleared and the doctor on call is alerted.' : lv.length > 1 ? 'Bays are being held for them.' : 'A bay is being held for them.'} Expected in about {eta}.</p>
            <p className="text-[15px] text-ink">Bring them to the emergency door, side gate. If things change, call <a href={TEL} className="font-semibold underline">{ER_LINE}</a>.</p>
          </section>
        )}

        {unit && <button type="button" className={`h-14 rounded-2xl text-base font-semibold ${sent ? 'border border-line bg-white text-ink' : 'bg-[#15172A] text-white'}`} onClick={() => setSent(!sent)}>{sent ? 'Change what I sent' : 'Send to the emergency team'}</button>}
        {unit && <a href={TEL} className="text-center text-sm font-semibold text-[#15172A] underline">Or call {ER_LINE}</a>}
      </main>
    </div>
  )
}

const ArrivalPage = () => (isLive ? <ArrivalLive /> : <ArrivalDemo />)

export default ArrivalPage
