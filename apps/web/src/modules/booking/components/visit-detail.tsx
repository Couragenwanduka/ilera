import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ErrorCard, Loading } from '@ilera/ui'
import Screen from '@/components/screen'
import { useAppointment, useCancel } from '../hooks/use-booking'
import VisitCard from './visit-card'

// Shown right after booking (?new=1) and when opening a visit.
const VisitPage = () => {
  const { id } = useParams()
  const isNew = useSearchParams()[0].get('new') === '1'
  const visit = useAppointment(id)
  const cancel = useCancel()
  const [asking, setAsking] = useState(false)
  // Demo ids are already short (VIS-12345); API ids are UUIDs, so show the first block.
  const ref = !id ? '' : id.startsWith('VIS-') || id.startsWith('seed-') ? id : id.split('-')[0].toUpperCase()
  const open = visit.data && (visit.data.status === 'PENDING' || visit.data.status === 'CONFIRMED')

  return (
    <Screen back={isNew ? undefined : '/visits'} title={isNew ? undefined : 'Your visit'}
      footer={<Link to={isNew ? '/' : '/visits'} className="flex h-[52px] items-center justify-center rounded-2xl bg-indigo font-semibold text-white no-underline">Done</Link>}>
      {visit.isPending && <Loading />}
      {visit.isError && <ErrorCard title="We could not open this visit." body={visit.error.message} />}
      {visit.isSuccess && (
        <>
          {isNew && (
            <div className="flex flex-col items-center gap-3 pt-8 pb-2 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-kola text-3xl text-white shadow-[0_0_0_10px_#FCE9DC]" aria-hidden="true">✓</span>
              <h1 className="m-0 font-display text-[30px] font-bold tracking-tight">You're booked</h1>
              <p className="m-0 text-sm text-muted">The clinic will confirm your visit.</p>
            </div>
          )}
          <VisitCard visit={visit.data} label={visit.data.doctorSpecialization ?? 'Visit'} />
          <section className="flex flex-col gap-1 rounded-3xl bg-white p-5">
            <span className="text-[13px] text-muted">Show this at reception</span>
            <span className="font-mono text-2xl tracking-wider">{ref}</span>
            <span className="mt-2 text-[13px] text-muted">Reason</span>
            <span className="text-[15px]">{visit.data.reason}</span>
          </section>

          {open && !isNew && (
            <div className="flex flex-col gap-2">
              <Link to={`/visits/${id}/online`} className="flex h-[52px] items-center justify-center rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink no-underline">Join online instead</Link>
              <Link to={`/visits/${id}/on-the-way`} className="flex h-[52px] items-center justify-center rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink no-underline">I'm on my way</Link>
              {!asking ? (
                <button type="button" onClick={() => setAsking(true)} className="h-[52px] rounded-2xl bg-transparent font-semibold text-alarm">Cancel this visit</button>
              ) : (
                <div role="alertdialog" aria-label="Cancel this visit?" className="flex flex-col gap-3 rounded-3xl bg-white p-5">
                  <p className="m-0 font-display text-lg font-bold">Cancel this visit?</p>
                  <p className="m-0 text-sm text-muted">The time goes back to other patients. You can book again any time.</p>
                  {cancel.isError && <p role="alert" className="m-0 text-sm text-alarm">{cancel.error.message}</p>}
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => cancel.mutate(id!, { onSuccess: () => setAsking(false) })} disabled={cancel.isPending}
                      className="h-12 rounded-2xl bg-alarm font-semibold text-white">{cancel.isPending ? 'One moment…' : 'Yes, cancel'}</button>
                    <button type="button" onClick={() => setAsking(false)} className="h-12 rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink">Keep it</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Screen>
  )
}

export default VisitPage
