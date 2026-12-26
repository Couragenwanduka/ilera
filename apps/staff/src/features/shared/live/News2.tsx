import { Note, Pill } from '../../../components/ui'
import type { News2 as Score, News2Band, Reading } from '../../../lib/api'

// The NEWS2 early-warning score, as the API works it out. A prompt for the clinician, never a decision.

const BAND: Record<News2Band, { word: string; tone: 'alarm' | 'kola' | 'muted' }> = {
  HIGH: { word: 'high', tone: 'alarm' },
  MEDIUM: { word: 'medium', tone: 'alarm' },
  LOW_MEDIUM: { word: 'one reading at 3', tone: 'kola' },
  LOW: { word: 'low', tone: 'muted' },
}

/** "7" or, when readings are missing, "at least 3". */
const scoreText = (n: Score) => (n.complete ? String(n.score) : `≥ ${n.score}`)

/** A short tag for lists. Shows nothing when there is no score. */
export const News2Pill = ({ news2 }: { news2: Score | null | undefined }) => {
  if (!news2 || news2.score == null || !news2.band) return null
  const b = BAND[news2.band]
  return <Pill tone={b.tone}>{news2.band === 'LOW' ? '' : '! '}NEWS2 {scoreText(news2)}{news2.band === 'LOW' ? '' : ` · ${b.word}`}</Pill>
}

/** The full score under a reading: total, trend, what scored 3, what to do and what is missing. */
export const News2Card = ({ reading }: { reading: Reading }) => {
  const n = reading.news2
  if (n.score == null || !n.band) return <p className="sub text-sm">Early-warning score: {n.notFor}</p>
  const b = BAND[n.band]
  const urgent = n.band !== 'LOW'
  const prev = reading.previousScore
  const trend = prev == null || !n.complete ? null : n.score > prev ? `↑ up from ${prev}` : n.score < prev ? `↓ down from ${prev}` : `same as before (${prev})`
  return (
    <div className={`flex flex-col gap-2 rounded-2xl p-3.5 ${urgent ? (b.tone === 'alarm' ? 'bg-[#FBE4E2] text-[#7A1A14]' : 'bg-[#FCE9DC] text-[#6B300A]') : 'bg-desk'}`} role={urgent ? 'alert' : undefined}>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-xs font-semibold">Early-warning score (NEWS2)</span>
        <span className="font-mono text-2xl font-bold">{urgent ? '! ' : ''}{scoreText(n)}</span>
        <span className="text-sm font-semibold">{b.word}</span>
        {trend && <span className="text-sm">{trend}</span>}
      </p>
      {n.red.length > 0 && <p className="text-sm"><span className="font-semibold">Scores 3 on its own: </span>{n.red.join(', ')}</p>}
      <p className="text-[15px]">{n.response}</p>
      {n.missing.length > 0 && <p className="text-sm"><span className="font-semibold">Not taken: </span>{n.missing.join(', ')}</p>}
      <p className="text-xs opacity-80">A prompt, not a decision: the clinician decides. Not checked for use in pregnancy. Uses oxygen scale 1, so patients with a lower oxygen target score higher than they should.</p>
    </div>
  )
}

/** Shown on the nurse's form after sending a reading that needs the doctor now. */
export const News2SentNote = ({ news2, doctor }: { news2: Score; doctor: string }) =>
  news2.band === 'MEDIUM' || news2.band === 'HIGH'
    ? <Note tone="alarm"><span className="font-bold">! </span>NEWS2 {scoreText(news2)}: tell {doctor} now, in person or by phone. Sending the reading alone is not enough.</Note>
    : null
