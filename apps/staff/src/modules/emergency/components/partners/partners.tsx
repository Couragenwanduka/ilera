import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { PageHead, Panel, Title } from '@/components/ui'
import { HOSPITAL, ER_LINE, ER_LINK } from '@/lib/demo/data'
import { isLive } from '@/lib/config'
import PartnersLive from './partners-live'

// Demo values for what the design leaves blank. Not real numbers or addresses.
const PARTNERS: Array<[string, string, string, string]> = [['frsc', 'FRSC, Enugu sector', 'Road crashes · 4 units', '11'], ['amb', 'State ambulance service', 'Ambulances · 2 crews', '7'], ['pol', 'Police, Central division', 'Assault and gunshot', '3'], ['fire', 'Fire service, Enugu', 'Burns and rescues', '1'], ['rc', 'Red Cross, Enugu branch', 'Asked to join on 18 Dec', '—']]
const LAST: Array<[string, string]> = [['FRSC RS-14 · road crash, 2 people, 1 red', 'today 14:02'], ['State ambulance · fall, 1 amber', 'today 09:40'], ['Police, Central division · gunshot, 1 red', 'yesterday 23:15']]

const PartnersDemo = () => {
  const confirm = useConfirm()
  const [approved, setApproved] = useState(false)
  const [code, setCode] = useState<Record<string, boolean>>({})
  const [copied, setCopied] = useState(false)
  const [listed, setListed] = useState(false)
  return (
    <>
      <PageHead kicker="Services that bring people in, and how they reach us" title="Emergency partners" />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Partners" className="overflow-hidden p-0!">
            <table className="w-full border-collapse text-sm">
              <thead><tr className="sub bg-desk/70 text-left text-xs">{['Partner', 'This month', 'Code'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {PARTNERS.map(([k, n, kind, c]) => { const rc = k === 'rc'; const on = rc ? approved : !!code[k]; return (
                  <tr key={k} className="border-t border-rule">
                    <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{n}</span><span className="sub text-xs font-normal">{rc && approved ? 'Joined today · code sent' : kind}</span></th>
                    <td className="px-4 py-3 font-mono">{rc && approved ? '0' : c}</td>
                    <td className="px-4 py-3">{rc && !approved
                      ? <button type="button" className="h-9 rounded-xl bg-accent px-3 text-sm font-semibold text-white" onClick={async () => { if (await confirm({ title: 'Let them in?', body: 'They get access to Ìlera.', yes: 'Let them in' })) { setApproved(true) } }}>Let them in</button>
                      : <button type="button" disabled={rc} className={`h-9 rounded-xl px-3 text-sm font-semibold ${on ? 'bg-accent-soft text-accent' : 'border border-line bg-white'}`} onClick={async () => { if (await confirm({ title: 'Send a new code?', body: 'The old code stops working.', yes: 'Send code' })) { setCode({ ...code, [k]: true }) } }}>{rc ? '✓ Active' : on ? '✓ New code sent' : 'New code'}</button>}</td>
                  </tr>
                ) })}
              </tbody>
            </table>
          </Panel>
          <Panel label="Last handovers">
            <Title>Last handovers</Title>
            <ul className="flex flex-col divide-y divide-rule text-sm">{LAST.map(([t, w]) => <li key={t} className="flex justify-between gap-3 py-2.5"><span>{t}</span><span className="sub whitespace-nowrap">{w}</span></li>)}</ul>
          </Panel>
        </div>
        <div className="flex flex-col gap-5">
          <Panel label="Who they call">
            <p className="sub text-xs font-semibold">Who they call</p>
            <p className="font-mono text-2xl font-semibold">{ER_LINE}</p>
            <p className="sub text-sm">Answered by the emergency nurse, day and night. Calls ring the emergency desk tablet and the nurse's phone.</p>
          </Panel>
          <Panel label="Pre-arrival link">
            <p className="sub text-xs font-semibold">Pre-arrival link</p>
            <p className="font-mono text-lg">{ER_LINK}</p>
            <p className="sub text-sm">Opens on any phone, no app. Each partner has its own code, so we know who sent it.</p>
            <button type="button" className={copied ? btn.done : btn.primary} onClick={() => { void navigator.clipboard?.writeText(`https://${ER_LINK}`).catch(() => {}); setCopied(true) }}>{copied ? '✓ Link copied' : 'Copy the link'}</button>
          </Panel>
          <Panel label="112, the national line">
            <p className="font-semibold">112, the national line</p>
            <p className="sub text-sm">Ask the state's 112 centre to list {HOSPITAL}, with {ER_LINE} and the beds you take, so callers are sent here.</p>
            <button type="button" aria-pressed={listed} className={`h-9 self-start rounded-xl px-3 text-sm font-semibold ${listed ? 'bg-accent-soft text-accent' : 'border border-line bg-white'}`} onClick={() => setListed(!listed)}>{listed ? '✓ Listed with 112' : 'Mark as listed'}</button>
          </Panel>
        </div>
      </div>
    </>
  )
}

const PartnersPage = () => (isLive ? <PartnersLive /> : <PartnersDemo />)

export default PartnersPage
