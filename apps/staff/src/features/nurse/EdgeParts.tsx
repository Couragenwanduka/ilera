import { type ReactNode, useState } from 'react'
import { btn } from '../../components/styles'
import { Option } from '../../components/ui'

// Pieces used inside the edge cases.
export const Box = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1 rounded-2xl bg-desk p-4"><p className="sub text-xs font-semibold">{label}</p>{children}</div>
)

export const Match = () => {
  const [m, setM] = useState(false)
  return (
    <Box label="Possible family · 15:20">
      <p className="text-[15px]">Mrs Ngozi Okeke called: her brother Ikenna, 31, rides okada on Ogui Rd. Red jacket. Not home since 14:00.</p>
      <button type="button" className={`${m ? btn.done : btn.secondary} mt-1 self-start`} onClick={() => setM(!m)}>{m ? '✓ Matched: Ikenna Okeke' : 'She is coming to see him'}</button>
      <p className="sub text-[13px]">She sees him in person before anything is shared. No photos sent by phone.</p>
    </Box>
  )
}
export const Major = () => {
  const [on, setOn] = useState(false)
  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-2xl p-4 ${on ? 'bg-alarm text-white' : 'bg-[#FBE4E2]'}`}>
      <span className="flex flex-1 flex-col"><span className="font-semibold">Major incident</span><span className="text-[13px] opacity-85">Calls off-duty staff, clears 6 ER beds, stops planned surgery for 2 h</span></span>
      <button type="button" aria-pressed={on} className={`h-11 rounded-xl px-4 font-semibold ${on ? 'bg-white text-alarm' : 'bg-alarm text-white'}`} onClick={() => setOn(!on)}>{on ? '✓ On · 41 staff told' : 'Turn on'}</button>
    </div>
  )
}
export const FakeChoice = () => {
  const [o, setO] = useState('')
  return (
    <div role="radiogroup" aria-label="What to send" className="flex flex-col gap-2">
      <Option on={o === 'send'} onClick={() => setO('send')} title="Send a van" sub="Normal job, red." />
      <Option on={o === 'look'} onClick={() => setO('look')} title="Ask FRSC to look first" sub="Van gets ready, leaves if they find someone." />
      <Option on={o === 'note'} onClick={() => setO('note')} title="Note it, send nothing" sub="Only when the caller said it was a joke." />
    </div>
  )
}
export const Tries = () => (
  <ol className="flex flex-col gap-2">
    {([['14:12:41', 'Line dropped', 'b'], ['14:12:45', 'Called back automatically, no answer', 'a'], ['14:12:46', 'SMS: "We are coming. Reply 1 if you cannot talk. Tap to send your place."', 'g'], ['14:13:30', 'Called back again, busy: she may be calling someone else', 'a'], ['14:14:05', 'She replied 1 and sent her pin. Exact now: 2 Ama St', 'g']] as const).map(([t, x, c]) => (
      <li key={t} className="flex gap-2.5 text-sm"><span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${c === 'b' ? 'bg-alarm' : c === 'a' ? 'bg-kola' : 'bg-[#2E8B57]'}`} /><span><span className="font-mono text-xs text-muted">{t}</span> {x}</span></li>
    ))}
  </ol>
)

