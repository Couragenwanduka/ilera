import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Choice, Note, PageHead, Panel, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { isLive } from '@/lib/config'
import DeathLive from './record-death-live'

// Recording a death. Calm, plain, and the doctor writes the cause: Ìlera never suggests one.
const DeathDemo = () => {
  const confirm = useConfirm()
  const [time, setTime] = useState('04:12')
  const [checker, setChecker] = useState('')
  const [cause, setCause] = useState('')
  const [coroner, setCoroner] = useState<'no' | 'yes'>('no')
  const [told, setTold] = useState(false)
  const [burial, setBurial] = useState(false)
  const [signed, setSigned] = useState(false)
  const ready = !!checker && told && cause.trim().length > 0
  const reset = () => setSigned(false)

  return (
    <>
      <PageHead kicker="Alhaji Bello Garba, 78 · Ward 1, bed 6 · stroke, admitted 3 days ago" title="Record a death" />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Confirm">
            <Title>1 · Confirm</Title>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">Time of death<input type="time" className={`${inputCls} font-mono`} value={time} onChange={(e) => { setTime(e.target.value); reset() }} /></label>
              <p className="flex flex-col gap-1 text-sm font-semibold">Confirmed by<span className="rounded-xl bg-desk px-3.5 py-2.5 font-normal">Dr Adaeze Okafor</span></p>
            </div>
            <p className="text-sm font-semibold">Checked with a second person</p>
            <Choice label="Checked with" value={checker} onChange={(v) => { setChecker(v); reset() }} options={[{ value: 'Nurse Bisi Lawal', label: 'Nurse Bisi Lawal' }, { value: 'Dr Yakubu', label: 'Dr Yakubu' }]} />
          </Panel>
          <Panel label="Cause">
            <Title right={<span className="sub text-xs">Ìlera never suggests a cause</span>}>2 · Cause, in your words</Title>
            <textarea rows={3} aria-label="Cause of death" className={inputCls} value={cause} onChange={(e) => { setCause(e.target.value); reset() }} placeholder={'1a Bleeding in the brain (stroke)\n1b High blood pressure, 12 years'} />
            <p className="text-sm">Does this need the police or coroner? Yes if violence, unknown cause, or within 24 hours of surgery.</p>
            <Choice label="Police or coroner" value={coroner} onChange={(v) => { setCoroner(v); reset() }} options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes, tell the police' }]} />
          </Panel>
          <Panel label="Tell the family">
            <Title right={<span className="sub text-xs">In person or by call. Never by text.</span>}>3 · Tell the family</Title>
            <p className="text-[15px]">Musa Garba, son · next of kin · at the hospital, waiting in the family room</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={told ? btn.done : btn.secondary} onClick={async () => { if (told || await confirm({ title: 'Record that you told the family?', body: 'The time is saved on the record.', yes: 'Record it' })) { setTold(!told); reset() } }}>{told ? `✓ Told in person, ${time > '04:40' ? time : '04:40'}` : 'I have told him'}</button>
              <button type="button" aria-pressed={burial} className={burial ? btn.done : btn.secondary} onClick={() => setBurial(!burial)}>{burial ? '✓ ' : ''}Family asked for burial today</button>
            </div>
          </Panel>
        </div>
        <Panel label="When you sign" className="self-start">
          <Title>When you sign</Title>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px]">
            <li>Bed 6 goes to cleaning</li>
            <li>His visits, reminders and messages stop</li>
            <li>Nothing new is added to the bill</li>
            <li>His record is locked, read only</li>
            <li>Patient support calls the family at 08:00</li>
          </ul>
          {coroner === 'yes' && <Note tone="kola">Release waits for the police report.</Note>}
          {burial && coroner === 'no' && <Note tone="safe">Release fast-tracked for burial today.</Note>}
          <button type="button" disabled={!ready && !signed} className={signed ? btn.done : btn.primary} onClick={async () => { if (signed || await confirm({ title: 'Sign the death record?', body: 'It goes to records and can\'t be changed after.', yes: 'Sign', tone: 'alarm' })) { setSigned(!signed) } }}>
            {signed ? '✓ Signed · sent to records' : !checker ? 'Pick who checked with you' : !cause.trim() ? 'Write the cause' : !told ? 'Tell the family first' : 'Sign the death record'}
          </button>
        </Panel>
      </div>
    </>
  )
}

const DeathPage = () => (isLive ? <DeathLive /> : <DeathDemo />)

export default DeathPage
