import { Panel, Pill, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { lagosDay } from '@/lib/format'
import { useAppCode, useGiveAppCode } from '../hooks/use-records'

/**
 * A walk-in without the app gets a one-time code, so the account they make joins this record.
 * The code shows once, here; it is not kept anywhere readable.
 */
const AppCodePanel = ({ id, hospitalNumber }: { id: string; hospitalNumber: string }) => {
  const status = useAppCode(id)
  const give = useGiveAppCode()
  if (!status.data) return null
  if (status.data.hasAccount) {
    return <Panel label="App account"><Title>App account</Title><Pill tone="safe">Uses the app</Pill></Panel>
  }
  return (
    <Panel label="App account">
      <Title>App account</Title>
      <p className="sub text-sm">No app account yet. Give a code so the account they make joins this record, not a new one.</p>
      {give.data ? (
        <div className="flex flex-col gap-1 rounded-xl bg-desk p-3">
          <p className="text-sm">Give this to the patient (write it on their card):</p>
          <p className="font-mono text-[26px] font-bold tracking-[0.15em]">{give.data.code}</p>
          <p className="text-sm">With hospital number <span className="font-mono font-semibold">{hospitalNumber}</span>. It works once, until {lagosDay(give.data.expiresAt)}.</p>
          <p className="sub text-[13px]">It will not show again. If it is lost, give a new one.</p>
        </div>
      ) : (
        <>
          {status.data.codeExpiresAt && <p className="text-sm">A code was given and works until {lagosDay(status.data.codeExpiresAt)}. A new one replaces it.</p>}
          <p className="text-sm font-semibold">Check their ID before giving a code: it opens this record.</p>
          <button type="button" className={btn.small} disabled={give.isPending} onClick={() => give.mutate(id)}>
            {status.data.codeExpiresAt ? 'Give a new app code' : 'Give an app code'}
          </button>
        </>
      )}
      {give.isError && <p role="alert" className="text-sm text-alarm">! {give.error.message}</p>}
    </Panel>
  )
}

export default AppCodePanel
