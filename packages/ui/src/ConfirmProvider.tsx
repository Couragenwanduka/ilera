import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ConfirmContext, type Ask } from './confirm-context'

type Open = Ask & { done: (yes: boolean) => void }

// One "Are you sure?" dialog for the whole app. Esc or "Go back" answers no.
const ConfirmProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState<Open | null>(null)
  const ref = useRef<HTMLDialogElement>(null)

  const ask = useCallback((a: Ask) => new Promise<boolean>((done) => setOpen({ ...a, done })), [])

  useEffect(() => {
    const d = ref.current
    if (open && d && !d.open) d.showModal()
  }, [open])

  const answer = (yes: boolean) => {
    ref.current?.close()
    open?.done(yes)
    setOpen(null)
  }

  const alarm = open?.tone === 'alarm'
  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {open && (
        <dialog
          ref={ref}
          aria-labelledby="confirm-title"
          onCancel={(e) => { e.preventDefault(); answer(false) }}
          className="m-auto w-[min(92vw,420px)] rounded-3xl border-0 bg-white p-0 text-ink shadow-[0_24px_60px_-12px_rgba(18,20,43,0.45)] backdrop:bg-[#12142B]/55"
        >
          {/* Focus lands on the dialog, not a button, so nothing looks pre-chosen. Tab reaches the buttons. */}
          <div autoFocus tabIndex={-1} className="flex flex-col gap-4 p-6 outline-none">
            <div className="flex flex-col gap-1.5">
              <h2 id="confirm-title" className="m-0 font-display text-xl font-bold">{open.title}</h2>
              {open.body && <p className="m-0 text-[15px] text-muted">{open.body}</p>}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="h-12 rounded-2xl border-[1.5px] border-line bg-white px-5 text-[15px] font-semibold text-ink hover:border-indigo" onClick={() => answer(false)}>{open.no ?? 'Go back'}</button>
              <button type="button" className={`h-12 rounded-2xl px-5 text-[15px] font-semibold text-white ${alarm ? 'bg-alarm hover:bg-[#8F1E18]' : 'bg-indigo hover:bg-indigo-deep'}`} onClick={() => answer(true)}>{open.yes}</button>
            </div>
          </div>
        </dialog>
      )}
    </ConfirmContext.Provider>
  )
}

export default ConfirmProvider
