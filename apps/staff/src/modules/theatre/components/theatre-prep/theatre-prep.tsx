import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { Check, Note, PageHead, Panel } from '@/components/ui'
import { isLive } from '@/lib/config'
import TheatrePrepLive from './theatre-prep-live'

const CHECKS = [
  { k: 'consent', label: 'Consent signed', sub: 'Signed 14:05 by Halima, Nurse Funke present' },
  { k: 'food', label: 'Nothing to eat since midnight', sub: 'Last ate 23:30. Sips of water until 14:00.' },
  { k: 'blood', label: 'Blood group and match', sub: 'O positive · 2 units ready at the lab' },
  { k: 'band', label: 'Name and allergy band on', sub: 'No allergies · checked against the record' },
  { k: 'anaes', label: 'Anaesthetist has seen her', sub: 'Dr Yakubu has not come yet' },
  { k: 'site', label: 'Site marked', sub: 'Left side, below the shoulder · marked by Dr Okafor' },
]

const TheatrePrepDemo = () => {
  const confirm = useConfirm()
  const [ok, setOk] = useState<Record<string, boolean>>({ consent: true, food: true, blood: true, band: true, site: true })
  const [called, setCalled] = useState(false)
  const [sent, setSent] = useState(false)
  const n = CHECKS.filter((c) => ok[c.k]).length
  const all = n === CHECKS.length
  const sub = (k: string, s: string) => (k !== 'anaes' ? s : ok.anaes ? 'Seen by Dr Yakubu at 15:10 · fit for surgery' : called ? 'Called at 14:22 · coming in 20 min' : s)

  return (
    <>
      <PageHead kicker="Ward 2, bed 4 · pacemaker · Theatre 2 at 16:00" title="Halima Yusuf, before surgery" right={<span className={`self-center rounded-full px-3 py-1 text-sm font-semibold ${all ? 'bg-safe text-[#1E6B43]' : 'chip'}`} role="status">{n} of 6</span>} />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel label="Checks">
          <ul className="flex flex-col gap-3">
            {CHECKS.map((c) => (
              <li key={c.k} className="flex flex-wrap items-center gap-3 rounded-2xl bg-desk p-3.5">
                <span className="flex-1"><Check on={!!ok[c.k]} onChange={(v) => { setOk({ ...ok, [c.k]: v }); setSent(false) }} label={c.label} sub={sub(c.k, c.sub)} /></span>
                {c.k === 'anaes' && !ok.anaes && <button type="button" className={called ? btn.done + ' h-9! text-sm' : btn.small} onClick={() => setCalled(true)}>{called ? '✓ Called' : 'Call him'}</button>}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel label="Right now" className="self-start">
          <p className="text-[15px] font-semibold">Right now</p>
          <dl className="grid grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-xl bg-[#FCE9DC] p-3"><dt className="text-xs font-semibold text-[#8A3F0E]">Pulse</dt><dd className="font-mono text-xl">104</dd></div>
            <div className="rounded-xl bg-desk p-3"><dt className="sub text-xs font-semibold">BP</dt><dd className="font-mono text-xl">128/80</dd></div>
            <div className="rounded-xl bg-desk p-3"><dt className="sub text-xs font-semibold">Last ate</dt><dd>23:30 last night</dd></div>
            <div className="rounded-xl bg-desk p-3"><dt className="sub text-xs font-semibold">Money</dt><dd>HMO approved · deposit paid</dd></div>
          </dl>
          <p className="sub text-[13px]">Money is shown so nobody is surprised. It never stops an emergency.</p>
          <button type="button" disabled={!all && !sent} className={sent ? btn.done : btn.primary} onClick={async () => { if (sent || await confirm({ title: 'Send her to theatre?', body: 'A porter is called to take her.', yes: 'Send to theatre' })) { setSent(!sent) } }}>{sent ? '✓ Porter called · leaves 15:40' : all ? 'Send to theatre' : `${6 - n} ${6 - n === 1 ? 'check' : 'checks'} left`}</button>
          <Note>Theatre will not take her until all 6 checks are done.</Note>
        </Panel>
      </div>
    </>
  )
}

const TheatrePrepPage = () => (isLive ? <TheatrePrepLive /> : <TheatrePrepDemo />)

export default TheatrePrepPage
