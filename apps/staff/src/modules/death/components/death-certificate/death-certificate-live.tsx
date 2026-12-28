import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { useStaff } from '@/lib/session'
import { useCertificate, useCertify, useDeath } from '../../hooks/use-death'
import type { CertAutopsy, CertCause, CertManner, CertPregnancy, Certificate, DeathView } from '../../types'

const lagosFull = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))

const MANNER: Array<[CertManner, string]> = [
  ['NATURAL', 'Disease (natural)'], ['ACCIDENT', 'Accident'], ['SELF_HARM', 'Intentional self-harm'], ['ASSAULT', 'Assault'],
  ['PENDING_INVESTIGATION', 'Pending investigation'], ['UNDETERMINED', 'Could not be determined'],
]
const AUTOPSY: Array<[CertAutopsy, string]> = [['NO', 'No'], ['PLANNED', 'Requested, not done yet'], ['DONE', 'Done; findings used']]
const PREGNANCY: Array<[CertPregnancy, string]> = [
  ['NOT_PREGNANT', 'Not pregnant'], ['PREGNANT', 'Pregnant at death'], ['WITHIN_42_DAYS', 'Pregnant within 42 days before death'], ['UNKNOWN', 'Not known'],
]
const LETTERS = ['a', 'b', 'c', 'd'] as const
const LINE_HINT = ['Disease or condition that led directly to death', 'Due to, or as a result of', 'Due to, or as a result of', 'Due to (the underlying cause)']
const label = <T extends string>(list: Array<[T, string]>, v: T | null) => list.find(([k]) => k === v)?.[1] ?? '—'

const Specimen = () => (
  <p className="rounded-lg border-2 border-dashed border-alarm px-3 py-2 text-center text-sm font-bold uppercase tracking-wide text-alarm">
    Specimen from a test app · not valid for registration
  </p>
)

const Row = ({ label: l, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[200px_1fr] gap-3 border-t border-rule py-2 text-[15px]"><dt className="sub">{l}</dt><dd className="m-0">{children}</dd></div>
)

/** The printable certificate. */
const Printed = ({ death, cert }: { death: DeathView; cert: Certificate }) => {
  const [openedAt] = useState(() => new Date().toISOString())
  const me = useStaff()
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex justify-end print:hidden"><button type="button" className={btn.primary} onClick={() => window.print()}>Print</button></div>
      <article aria-label="Certificate of cause of death" className="death-notice panel flex flex-col gap-4 p-8">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="sub text-sm font-semibold">Ìlera hospital</p>
            <h1 className="font-display text-2xl font-bold">Medical certificate of cause of death</h1>
          </div>
          <p className="text-right font-mono text-sm">{cert.number}<br /><span className="sub">{death.reference}</span></p>
        </header>
        <Specimen />
        <dl className="m-0">
          <Row label="Name">{death.patient?.name ?? death.description ?? 'Not known yet'}</Row>
          <Row label="Hospital number">{death.patient ? <span className="font-mono">{death.patient.hospitalNumber}</span> : 'Record not linked yet'}</Row>
          <Row label="Date and time of death">{lagosFull(death.diedAt)}</Row>
        </dl>
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-bold">Part I · The chain of events leading to death</h2>
          {cert.chain ? (
            <table className="w-full text-[15px]">
              <thead><tr className="sub text-left text-xs"><th className="w-8 py-1"></th><th className="py-1">Condition</th><th className="w-40 py-1">Onset to death</th></tr></thead>
              <tbody>
                {cert.chain.map((c, i) => (
                  <tr key={i} className="border-t border-rule align-top">
                    <td className="py-2 font-mono">({LETTERS[i]})</td>
                    <td className="py-2">{c.condition}<span className="sub block text-xs">{LINE_HINT[i]}</span></td>
                    <td className="py-2">{c.interval ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="sub text-sm">Shown to doctors and nurses only.</p>}
          <h2 className="text-base font-bold">Part II · Other significant conditions contributing to death</h2>
          <p className="text-[15px]">{cert.chain ? (cert.otherConditions ?? 'None given') : <span className="sub">Shown to doctors and nurses only.</span>}</p>
        </section>
        <dl className="m-0">
          <Row label="Manner of death">{label(MANNER, cert.manner)}</Row>
          <Row label="Autopsy">{label(AUTOPSY, cert.autopsy)}</Row>
          {cert.pregnancy && <Row label="Pregnancy">{label(PREGNANCY, cert.pregnancy)}</Row>}
          <Row label="Police or coroner told">{death.needsPolice ? `Yes${death.policeReference ? ` · report ${death.policeReference}` : ''}` : 'No'}</Row>
          <Row label="Certified by">{cert.doctorName} · MDCN <span className="font-mono">{cert.mdcnNumber}</span></Row>
          <Row label="Signed">{lagosFull(cert.certifiedAt)}</Row>
        </dl>
        <Specimen />
        <footer className="sub border-t border-rule pt-3 text-xs">
          Printed {lagosFull(openedAt)}{me ? ` by ${me.name}` : ''}. A made-up layout for testing, not an official form. The signed certificate can't be changed.
        </footer>
      </article>
    </div>
  )
}

const empty: CertCause = { condition: '', interval: '' }

/** The doctor writes the chain of causes. Ìlera suggests nothing. */
const Write = ({ death }: { death: DeathView }) => {
  const confirm = useConfirm()
  const certify = useCertify()
  const [lines, setLines] = useState<CertCause[]>([{ ...empty }, { ...empty }, { ...empty }, { ...empty }])
  const [other, setOther] = useState('')
  const [manner, setManner] = useState<CertManner | ''>('')
  const [autopsy, setAutopsy] = useState<CertAutopsy | ''>('')
  const [pregnancy, setPregnancy] = useState<CertPregnancy | ''>('')
  const [mdcn, setMdcn] = useState('')
  const filled = lines.map((l) => l.condition.trim() !== '')
  const gap = filled.some((f, i) => f && i > 0 && !filled[i - 1])
  const ready = filled[0] && !gap && manner && autopsy && mdcn.trim()
  const setLine = (i: number, k: keyof CertCause, v: string) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)))
  const female = death.patient?.gender === 'FEMALE'

  const submit = async () => {
    if (!ready) return
    if (!(await confirm({ title: 'Sign the certificate?', body: 'It cannot be changed after you sign.', yes: 'Sign' }))) return
    const pick = (l: CertCause) => (l.condition.trim() ? { condition: l.condition.trim(), interval: l.interval?.trim() || null } : undefined)
    certify.mutate({
      id: death.id, a: pick(lines[0])!, b: pick(lines[1]), c: pick(lines[2]), d: pick(lines[3]),
      otherConditions: other.trim() || undefined, manner, autopsy, pregnancy: pregnancy || undefined, mdcnNumber: mdcn.trim(),
    })
  }

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <PageHead kicker={`Deaths · ${death.reference}`} title="Certificate of cause of death" />
      <Note>A made-up certificate for this test app, in the usual international layout. Every copy says it is a specimen. Write the causes in your own words; Ìlera suggests none.</Note>
      <Panel label="Part I">
        <Title>Part I · The chain of events</Title>
        <p className="sub text-[13px]">Start with (a), what led directly to death. Each line below is what caused the one above. Use as many lines as you need, in order.</p>
        {lines.map((l, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_160px]">
            <label className="flex flex-col gap-1 text-sm font-semibold">({LETTERS[i]}) {LINE_HINT[i]}
              <input className={inputCls} maxLength={300} value={l.condition} onChange={(e) => setLine(i, 'condition', e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Onset to death
              <input className={inputCls} maxLength={40} placeholder="e.g. 3 days" value={l.interval ?? ''} onChange={(e) => setLine(i, 'interval', e.target.value)} />
            </label>
          </div>
        ))}
        {gap && <Note tone="kola">Fill the lines in order: (b) before (c), and (c) before (d).</Note>}
      </Panel>
      <Panel label="Part II">
        <Title>Part II · Other significant conditions</Title>
        <textarea rows={2} aria-label="Other significant conditions" className={inputCls} maxLength={600} value={other} onChange={(e) => setOther(e.target.value)} />
      </Panel>
      <Panel label="About the death">
        <Title>About the death</Title>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">Manner of death
            <select className={inputCls} value={manner} onChange={(e) => setManner(e.target.value as CertManner)}><option value="">Choose…</option>{MANNER.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Autopsy
            <select className={inputCls} value={autopsy} onChange={(e) => setAutopsy(e.target.value as CertAutopsy)}><option value="">Choose…</option>{AUTOPSY.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          {female && (
            <label className="flex flex-col gap-1 text-sm font-semibold">Pregnancy (optional)
              <select className={inputCls} value={pregnancy} onChange={(e) => setPregnancy(e.target.value as CertPregnancy)}><option value="">Not answered</option>{PREGNANCY.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
          )}
          <label className="flex flex-col gap-1 text-sm font-semibold">Your MDCN number
            <input className={inputCls} maxLength={20} value={mdcn} onChange={(e) => setMdcn(e.target.value)} />
          </label>
        </div>
        {death.needsPolice && <Note tone="kola">The police or coroner were told about this death{death.policeReference ? ` (report ${death.policeReference})` : ''}. The certificate shows it.</Note>}
      </Panel>
      {certify.isError && <Note tone="alarm">{certify.error.message} What you typed is still here.</Note>}
      <button type="button" className={`${btn.primary} self-start`} disabled={!ready || certify.isPending} onClick={() => void submit()}>Sign the certificate</button>
    </div>
  )
}

const DeathCertificateLive = () => {
  const { id } = useParams()
  const me = useStaff()
  const death = useDeath(id ?? null)
  const cert = useCertificate(id ?? null)
  if (death.isPending || cert.isPending) return <Loading label="Loading the certificate" />
  if (death.isError) return <ErrorCard title="We could not load this death record." body={death.error.message} />
  if (cert.isError) return <ErrorCard title="We could not load the certificate." body={cert.error.message} />
  if (cert.data) return <Printed death={death.data} cert={cert.data} />
  if (me?.role === 'Doctor') return <Write death={death.data} />
  return (
    <>
      <PageHead kicker={`Deaths · ${death.data.reference}`} title="Certificate of cause of death" />
      <Note>No doctor has written the certificate yet. A doctor writes it from the death record.</Note>
    </>
  )
}

export default DeathCertificateLive
