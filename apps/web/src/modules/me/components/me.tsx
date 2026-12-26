import { useConfirm } from '@ilera/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import Screen from '../../components/Screen'
import { Label } from '../../components/Section'
import { API_MODE } from '../../lib/config'
import { updateDemo, useDemo } from '../../lib/demo/store'
import { HMO, HOSPITAL, PATIENT_NO } from '../../lib/demo/world'
import { setSession, useSession } from '../auth/session'

const LANGS = ['English', 'Hausa', 'Yorùbá', 'Igbo']

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-3 border-t border-mist py-3 first:border-0 first:pt-0 last:pb-0">
    <span className="text-[15px] text-muted">{label}</span>
    <span className="text-right text-[15px] font-semibold">{value}</span>
  </div>
)

const MePage = () => {
  const confirm = useConfirm()
  const me = useSession()!.me
  const qc = useQueryClient()
  const demo = useDemo()
  const [lang, setLang] = useState('English')
  const [sms, setSms] = useState(true)

  const signOut = () => { qc.clear(); setSession(null) }
  const resetDemo = () => {
    localStorage.removeItem('ilera.demo.appointments')
    updateDemo({ paid: false, taken: {}, familyAdded: true, freshAccount: false, offline: false })
    qc.invalidateQueries()
  }

  return (
    <Screen title="Me" tabs>
      <section className="flex items-center gap-4 rounded-3xl bg-white p-5">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-peach font-display text-lg font-bold text-amber-ink">{me.firstName[0]}{me.lastName[0]}</span>
        <span className="flex flex-col">
          <span className="font-display text-xl font-bold">{me.firstName} {me.lastName}</span>
          <span className="font-mono text-[13px] text-muted">{PATIENT_NO}</span>
        </span>
      </section>

      <section className="flex flex-col rounded-3xl bg-white p-5">
        <Row label="Hospital" value={HOSPITAL.name} />
        <Row label="HMO" value={HMO} />
        <Row label="Emergency contact" value="Ifeanyi Eze · Brother" />
      </section>

      <Label>Language</Label>
      <div role="radiogroup" aria-label="Language" className="grid grid-cols-4 gap-2">
        {LANGS.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={lang === n} onClick={() => setLang(n)}
            className={`h-10 rounded-xl text-[13px] font-semibold ${lang === n ? 'bg-ink text-white' : 'bg-white text-ink'}`}>{n}</button>
        ))}
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-3xl bg-white p-5">
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">SMS reminders</span>
          <span className="text-[13px] text-muted">Visits, medicine and results</span>
        </span>
        <input type="checkbox" role="switch" checked={sms} onChange={() => setSms(!sms)} className="h-6 w-6 accent-indigo" />
      </label>

      <Link to="/messages" className="flex items-center justify-between rounded-3xl bg-white p-4 text-ink no-underline">
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">Messages</span>
          <span className="text-[13px] text-muted">Write to a doctor you have booked with</span>
        </span>
        <span aria-hidden="true" className="text-xl">›</span>
      </Link>

      <Label>Moments from the design</Label>
      <Link to="/moments/after-a-death" className="flex items-center justify-between rounded-3xl bg-white p-4 text-ink no-underline">
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">When a patient dies</span>
          <span className="text-[13px] text-muted">What another family sees</span>
        </span>
        <span aria-hidden="true" className="text-xl">›</span>
      </Link>

      {API_MODE === 'demo' && (
        <>
          <Label>Demo</Label>
          <section className="flex flex-col gap-2 rounded-3xl bg-white p-5">
            <span className="text-sm text-muted">Everything here is made up and stays in this browser.</span>
            <button type="button" onClick={() => updateDemo({ familyAdded: !demo.familyAdded })} className="h-11 rounded-xl bg-mist text-sm font-semibold text-indigo">
              {demo.familyAdded ? 'Show Family as empty' : 'Bring the family back'}
            </button>
            <button type="button" onClick={() => updateDemo({ freshAccount: !demo.freshAccount })} className="h-11 rounded-xl bg-mist text-sm font-semibold text-indigo">
              {demo.freshAccount ? 'Show my visits and results' : 'Show a new account, with nothing yet'}
            </button>
            <button type="button" onClick={() => updateDemo({ offline: true })} className="h-11 rounded-xl bg-mist text-sm font-semibold text-indigo">Pretend the phone is offline</button>
            <button type="button" onClick={async () => { if (await confirm({ title: 'Start the demo again?', body: 'Everything you did in the demo is cleared.', yes: 'Start again' })) { resetDemo() } }} className="h-11 rounded-xl bg-mist text-sm font-semibold text-indigo">Start the demo again</button>
          </section>
        </>
      )}

      <button type="button" onClick={async () => { if (await confirm({ title: 'Sign out?', body: 'You\'ll need to sign in again.', yes: 'Sign out' })) { signOut() } }} className="h-[52px] rounded-2xl border-[1.5px] border-line bg-white font-semibold text-alarm">Sign out</button>
    </Screen>
  )
}

export default MePage
