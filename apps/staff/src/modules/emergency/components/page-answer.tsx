import { useReplyPage } from '../hooks/use-er'
import type { PageView } from '../types'

// "I'm coming" or "Can't". No confirm step: a page must be answered in one tap.
const PageAnswer = ({ p, tone = 'alarm' }: { p: PageView; tone?: 'alarm' | 'phone' }) => {
  const reply = useReplyPage()
  if (p.closedAt) return <p className="text-[15px] font-semibold">This page is closed.</p>
  if (p.answer === 'COMING') return <p className="text-[15px] font-semibold">✓ {p.pagedBy ?? 'The nurse'} knows you are coming.</p>
  if (p.answer === 'CANT') return <p className="text-[15px] font-semibold">Passed on{p.passedToDoctor ? ` to ${p.passedToDoctor}` : ''}. You can still go.</p>
  return (
    <div className={`flex gap-2 ${tone === 'phone' ? 'flex-col' : 'flex-wrap'}`}>
      <button type="button" disabled={reply.isPending} onClick={() => reply.mutate({ id: p.id, answer: 'COMING' })}
        className={`rounded-2xl bg-white px-6 font-semibold text-alarm ${tone === 'phone' ? 'h-14 text-[17px]' : 'h-12'}`}>I'm coming</button>
      <button type="button" disabled={reply.isPending} onClick={() => reply.mutate({ id: p.id, answer: 'CANT' })}
        className="h-12 rounded-2xl border border-white/50 px-5 font-semibold text-white">Can't, pass it on</button>
      {reply.isError && <p role="alert" className="text-sm font-semibold">! {reply.error.message}</p>}
    </div>
  )
}

export default PageAnswer
