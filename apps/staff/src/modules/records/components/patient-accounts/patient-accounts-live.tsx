import { ErrorCard, Loading } from '@ilera/ui'
import { Fragment, useDeferredValue, useState } from 'react'
import { PageHead, Panel, Pill } from '@/components/ui'
import { lagosDay, shortDate } from '@/lib/format'
import { useAccounts } from '@/modules/admin'
import AppCodePanel from '../app-code'

// Patient accounts for the desk: who has the app and when they last came. No medical records here.
const PatientsLive = () => {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const query = useDeferredValue(q.trim())
  const acc = useAccounts(query)
  return (
    <>
      <PageHead kicker="Accounts only, no medical records" title="Patients" right={
        <input type="search" aria-label="Find a patient" placeholder="Name or PT number" className="h-11 w-64 rounded-xl border-[1.5px] border-line bg-white px-3.5 text-[15px]" value={q} onChange={(e) => setQ(e.target.value)} />
      } />
      {acc.isPending && <Loading label="Loading accounts" />}
      {acc.isError && <ErrorCard title="We could not load accounts." body={acc.error.message} />}
      {acc.data && (
        <>
          <dl className="grid grid-cols-3 gap-3">
            {([[acc.data.total, 'patients'], [acc.data.joinedThisWeek, 'joined this week'], [acc.data.withoutApp, 'without the app']] as const).map(([n, l]) => (
              <div key={l} className="panel p-4"><dd className="font-display text-[28px] font-bold">{n}</dd><dt className="sub text-sm">{l}</dt></div>
            ))}
          </dl>
          <Panel label="Patient accounts" className="overflow-hidden p-0!">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead><tr className="sub bg-desk/70 text-left text-xs">{['Patient', 'Phone', 'Joined', 'Last visit', 'Account'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {acc.data.accounts.map((a) => (
                    <Fragment key={a.id}>
                    <tr className="border-t border-rule">
                      <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{a.name}</span><span className="sub font-mono text-xs font-normal">{a.hospitalNumber}</span></th>
                      <td className="px-4 py-3 font-mono">{a.phoneEnd ? `••• ••• ${a.phoneEnd}` : '—'}</td>
                      <td className="px-4 py-3">{a.joined ? shortDate(a.joined) : '—'}</td>
                      <td className="px-4 py-3">{a.lastVisit ? lagosDay(a.lastVisit) : '—'}</td>
                      <td className="px-4 py-3">{a.hasApp ? <Pill tone="safe">Uses the app</Pill> : (
                        <span className="flex items-center gap-2"><Pill>Desk only</Pill>
                          <button type="button" className="text-xs font-semibold text-indigo" aria-expanded={open === a.id} onClick={() => setOpen(open === a.id ? null : a.id)}>App code</button></span>
                      )}</td>
                    </tr>
                    {open === a.id && !a.hasApp && <tr><td colSpan={5} className="px-4 pb-4"><AppCodePanel id={a.id} hospitalNumber={a.hospitalNumber} /></td></tr>}
                    </Fragment>
                  ))}
                  {!acc.data.accounts.length && <tr><td colSpan={5} className="sub px-4 py-8 text-center">No patients match.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </>
  )
}

export default PatientsLive
