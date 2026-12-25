import { naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Avatar, Note, Option, PageHead, Panel, Title } from '../../components/ui'
import { btn, inputCls } from '../../components/styles'
import { HMO } from '../../lib/demo/data'
import { dayLabel } from '../../lib/time'
import { isLive } from '../../lib/config'
import BookSurgeryLive from './live/BookSurgeryLive'

type Urg = 'today' | 'week' | 'plan'
const URG: Array<{ key: Urg; label: string; sub: string }> = [{ key: 'today', label: 'Today', sub: 'Life at risk' }, { key: 'week', label: 'This week', sub: 'Gets worse if it waits' }, { key: 'plan', label: 'Planned', sub: 'Within a month' }]
const SLOTS: Record<Urg, string[]> = {
  today: ['Today 16:00 · Theatre 2'],
  week: [`${dayLabel(1)} 13:00 · Theatre 2`, `${dayLabel(2)} 09:00 · Theatre 1`, `${dayLabel(3)} 11:00 · Theatre 2`],
  plan: [`${dayLabel(13)} 09:00 · Theatre 1`, `${dayLabel(15)} 13:00 · Theatre 2`],
}
const QUOTE: Array<[string, number]> = [['Stent and the kit', 1_200_000], ['Theatre and team', 450_000], ['2 nights after, medicines', 200_000]]
const TOTAL = QUOTE.reduce((a, [, n]) => a + n, 0)
const APPROVED = 1_500_000

const BookSurgeryDemo = () => {
  const confirm = useConfirm()
  const [surgery, setSurgery] = useState('Heart stent (PCI), 90 minutes')
  const [urg, setUrg] = useState<Urg>('week')
  const [slot, setSlot] = useState(0)
  const [hmo, setHmo] = useState<'none' | 'asked' | 'yes'>('none')
  const [booked, setBooked] = useState(false)
  const slots = SLOTS[urg]
  const today = urg === 'today'
  const approved = hmo === 'yes'

  return (
    <>
      <PageHead kicker="Emeka Nwosu, 58 · Ward 2, bed 1 · reads Igbo" title="Book a surgery" />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Surgery">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Surgery
              <input className={inputCls} value={surgery} onChange={(e) => { setSurgery(e.target.value); setBooked(false) }} />
            </label>
            <Title>How soon</Title>
            <div role="radiogroup" aria-label="How soon" className="grid gap-2 md:grid-cols-3">
              {URG.map((u) => <Option key={u.key} on={urg === u.key} onClick={() => { setUrg(u.key); setSlot(0); setBooked(false) }} title={u.label} sub={u.sub} />)}
            </div>
            <Title>Free times that fit 90 minutes</Title>
            <div role="radiogroup" aria-label="Time" className="flex flex-wrap gap-2">
              {slots.map((s, i) => <button key={s} type="button" role="radio" aria-checked={slot === i} onClick={() => { setSlot(i); setBooked(false) }} className={`h-10 rounded-xl px-3.5 text-sm ${slot === i ? 'bg-indigo font-semibold text-white' : 'border border-line bg-white text-ink'}`}>{s}</button>)}
            </div>
          </Panel>
          <Panel label="Team">
            <div className="grid gap-3 sm:grid-cols-2">
              <p className="flex items-center gap-2.5"><Avatar ini="MY" kind="doctor" size={34} /><span className="flex flex-col"><span className="text-sm font-semibold">Anaesthetist</span><span className="sub text-[13px]">Dr Yakubu · free then</span></span></p>
              <p className="flex items-center gap-2.5"><Avatar ini="BL" kind="nurse" size={34} /><span className="flex flex-col"><span className="text-sm font-semibold">Theatre nurse</span><span className="sub text-[13px]">Nurse Bisi · free then</span></span></p>
            </div>
            <Note>Booking sends Emeka the consent to read in Igbo, and tells Ward 2 to stop food at midnight.</Note>
          </Panel>
        </div>
        <Panel label="Quote" className="self-start">
          <Title>Quote, shown to the family first</Title>
          <dl className="flex flex-col divide-y divide-rule text-[15px]">
            {QUOTE.map(([l, n]) => <div key={l} className="flex justify-between py-2"><dt>{l}</dt><dd className="font-mono">{naira(n)}</dd></div>)}
            <div className="flex justify-between py-2 font-semibold"><dt>Total</dt><dd className="font-mono">{naira(TOTAL)}</dd></div>
            <div className="flex justify-between py-2"><dt>{HMO}</dt><dd className={approved ? 'font-semibold text-[#1E6B43]' : hmo === 'asked' ? 'text-[#8A3F0E]' : 'sub'}>{approved ? `✓ approved ${naira(APPROVED)}` : hmo === 'asked' ? 'asked · usually 1 day' : 'not asked yet'}</dd></div>
            <div className="flex justify-between py-2 font-semibold"><dt>Deposit before the day</dt><dd className="font-mono">{today ? 'None today' : naira(approved ? TOTAL - APPROVED : TOTAL)}</dd></div>
          </dl>
          <button type="button" className={approved ? btn.done : btn.secondary} onClick={() => setHmo(hmo === 'none' ? 'asked' : hmo === 'asked' ? 'yes' : 'none')}>
            {approved ? '✓ HMO approved' : hmo === 'asked' ? 'Mark as approved (demo)' : 'Ask the HMO to approve'}
          </button>
          <Note tone={today ? 'safe' : 'muted'}>{today ? 'Today means life at risk: the surgery goes ahead and the money is sorted after.' : 'The family pays the deposit on the phone. The theatre slot is held 24 hours for it.'}</Note>
          <button type="button" className={booked ? btn.done + ' h-auto! min-h-12 py-2' : btn.primary} onClick={async () => { if (booked || await confirm({ title: 'Book this theatre time?', body: 'Theatre and the patient are told.', yes: 'Book' })) { setBooked(!booked) } }}>{booked ? `✓ Booked: ${slots[slot]}` : `Book ${slots[slot].split(' · ')[0]}`}</button>
        </Panel>
      </div>
    </>
  )
}

const BookSurgeryPage = () => (isLive ? <BookSurgeryLive /> : <BookSurgeryDemo />)

export default BookSurgeryPage
