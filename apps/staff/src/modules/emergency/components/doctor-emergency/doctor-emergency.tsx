import { useState } from 'react'
import { Link } from 'react-router'
import { Note, Option, PageHead, Panel, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { isLive } from '@/lib/config'
import EmergencyLive from './doctor-emergency-live'

const ORDERS = [
  ['blood', 'Blood, 2 units', 'Group O until his group is known'], ['xray', 'X-ray, left leg', 'Portable, in resus'],
  ['surg', 'Call the surgeon', 'Dr Ibe, on call for theatre'], ['tet', 'Tetanus jab', 'Nurse gives it'],
] as const
const NEXT = [
  { key: 'theatre', label: 'To theatre', sub: 'Surgery booked as urgent', what: 'Theatre 1 held for 15:00. The surgeon and anaesthetist are told. Consent is taken when he can talk it through.', to: '/theatre' },
  { key: 'admit', label: 'Admit to a ward', sub: 'Bed and deposit', what: 'Ward 1 bed 6 held. The bill opens now; nobody asks for the deposit until family is found.', to: '/admit' },
  { key: 'home', label: 'Send home', sub: 'With a note and follow-up', what: 'A follow-up visit is booked. The bill is paid at the desk before he leaves, or put on a plan.' },
  { key: 'refer', label: 'Refer', sub: 'To a bigger hospital', what: 'A referral letter is written. The ambulance is called. His record goes with him.' },
]

const EmergencyDemo = () => {
  const [page, setPage] = useState<'ask' | 'yes' | 'no'>('ask')
  const [orders, setOrders] = useState<Record<string, boolean>>({})
  const [next, setNext] = useState<string | null>(null)
  const n = NEXT.find((x) => x.key === next)
  const sent = Object.values(orders).some(Boolean)

  return (
    <>
      <PageHead kicker="You are on call for emergency until 20:00" title="Emergency"
        right={<>
          <Link to="/emergency/van" className={btn.small + ' h-10'}>Video from AMB-2 · arrest</Link>
          <Link to="/emergency/paged" className={btn.small + ' h-10'}>The alert on your phone</Link>
        </>} />

      <section aria-label="Page" aria-live="polite" className={`flex flex-col gap-3 rounded-3xl p-5 ${page === 'no' ? 'bg-mist text-ink' : `bg-alarm text-white ${page === 'ask' ? 'page-pulse' : ''}`}`}>
        <p className="font-mono text-xs font-medium tracking-wider">{page === 'ask' ? 'RED · PAGE · 14:07 · ANSWER NOW' : page === 'yes' ? 'RED · YOU ARE ON IT' : 'RED · PASSED ON'}</p>
        <p className="font-display text-2xl font-bold">Unknown man, about 30 · resus</p>
        <p className="max-w-2xl text-[15px]">Road crash, bleeding from the left leg. Pulse 128, BP 90/60. Paged by Nurse Funke at 14:07.</p>
        {page === 'ask' ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="h-12 rounded-2xl bg-white px-6 font-semibold text-alarm" onClick={() => setPage('yes')}>I'm coming</button>
            <button type="button" className="h-12 rounded-2xl border border-white/50 px-5 font-semibold" onClick={() => setPage('no')}>Can't, page Dr Bello</button>
          </div>
        ) : (
          <p className="flex flex-wrap items-center gap-3 text-[15px] font-semibold">
            {page === 'yes' ? 'Nurse Funke sees: Dr Okafor, 2 min' : 'Dr Bello is paged. You can still go.'}
            <button type="button" className="text-sm underline underline-offset-4" onClick={() => setPage(page === 'yes' ? 'ask' : 'yes')}>{page === 'yes' ? 'Undo' : "I'm coming after all"}</button>
          </p>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Vitals">
            <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-2xl bg-[#FBE4E2] p-3"><dt className="text-xs font-semibold text-alarm">Pulse</dt><dd className="font-mono text-2xl">{sent ? 118 : 128}</dd></div>
              <div className="rounded-2xl bg-[#FBE4E2] p-3"><dt className="text-xs font-semibold text-alarm">BP</dt><dd className="font-mono text-2xl">{orders.blood ? '100/66' : '90/60'}</dd></div>
              <div className="rounded-2xl bg-desk p-3"><dt className="sub text-xs font-semibold">Oxygen</dt><dd className="font-mono text-2xl">96%</dd></div>
              <div className="rounded-2xl bg-desk p-3"><dt className="sub text-xs font-semibold">In resus</dt><dd className="font-mono text-2xl">{page === 'yes' ? '9 min' : '6 min'}</dd></div>
            </dl>
            <p className="sub text-[13px]">Done by the nurse: pressure on the wound, drip running, blood taken for group.</p>
          </Panel>
          <Panel label="Quick orders">
            <Title>Quick orders · tap to send</Title>
            <div className="grid gap-2 sm:grid-cols-2">
              {ORDERS.map(([k, label, sub]) => {
                const on = !!orders[k]
                return (
                  <button key={k} type="button" aria-pressed={on} onClick={() => setOrders({ ...orders, [k]: !on })}
                    className={`flex flex-col rounded-2xl border-[1.5px] p-3.5 text-left ${on ? 'border-transparent bg-safe text-[#1E4D33]' : 'border-line bg-white text-ink'}`}>
                    <span className="font-semibold">{on ? '✓ ' : ''}{label}</span><span className="text-[13px] opacity-80">{on ? `Sent · ${sub}` : sub}</span>
                  </button>
                )
              })}
            </div>
          </Panel>
        </div>
        <Panel label="When he is stable">
          <Title>When he is stable</Title>
          <div role="radiogroup" aria-label="Next step" className="flex flex-col gap-2">
            {NEXT.map((x) => <Option key={x.key} on={next === x.key} onClick={() => setNext(x.key)} title={x.label} sub={x.sub} />)}
          </div>
          <Note tone={n ? 'safe' : 'muted'}>{n ? n.what : 'Pick one once he is stable. Until then, keep treating.'}</Note>
          {n?.to && <Link to={n.to} className={btn.primary}>{n.key === 'admit' ? 'Open the admit form' : 'Open the theatre list'}</Link>}
          <p className="sub text-[13px]">Nobody asks for money before emergency care.</p>
        </Panel>
      </div>
    </>
  )
}

const EmergencyPage = () => (isLive ? <EmergencyLive /> : <EmergencyDemo />)

export default EmergencyPage
