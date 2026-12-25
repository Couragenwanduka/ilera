import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '../../components/styles'
import { Note, PageHead, Panel, Pill, Title } from '../../components/ui'
import { isLive } from '../../lib/config'
import WardLive from './live/WardLive'

type Bed = { n: number; who?: string; sub: string; state: 'stable' | 'watch' | 'free' | 'cleaning'; id?: string }
const START: Bed[] = [
  { n: 1, who: 'Emeka Nwosu', sub: 'Stable · dressing 11:30', state: 'stable', id: 'emeka' },
  { n: 2, sub: 'Free, clean', state: 'free' },
  { n: 3, who: 'Rukayat Sule', sub: 'Stable · going home today', state: 'stable', id: 'rukayat' },
  { n: 4, who: 'Halima Yusuf', sub: 'Watch · obs due 12:00', state: 'watch', id: 'halima' },
  ...[5, 6].map((n) => ({ n, sub: 'Free, clean', state: 'free' as const })),
  { n: 7, sub: 'Needs cleaning', state: 'cleaning' },
  ...[8, 9, 10, 11, 12].map((n) => ({ n, sub: 'Free, clean', state: 'free' as const })),
]
const STYLE: Record<Bed['state'], string> = {
  stable: 'bg-teal-soft text-teal', watch: 'bg-[#FCE9DC] text-[#8A3F0E] ring-2 ring-kola', free: 'border-[1.5px] border-dashed border-line text-muted', cleaning: 'bg-[repeating-linear-gradient(45deg,#ECEEF5,#ECEEF5_6px,#F6F7FB_6px,#F6F7FB_12px)] text-muted',
}
const LEGEND: Array<[Bed['state'], string]> = [['stable', 'Stable'], ['watch', 'Watch'], ['free', 'Free'], ['cleaning', 'Cleaning']]
const PULSE = [88, 92, 98, 104]

const WardDemo = () => {
  const confirm = useConfirm()
  const [beds, setBeds] = useState(START)
  const [sel, setSel] = useState(4)
  const [obs, setObs] = useState('')
  const [told, setTold] = useState(false)
  const [admitInfo, setAdmitInfo] = useState(false)
  const bed = beds.find((b) => b.n === sel)!
  const used = beds.filter((b) => b.who).length
  const free = beds.filter((b) => b.state === 'free').length
  const pulses = obs ? [...PULSE, Number(obs)] : PULSE
  const cleanBed = (n: number) => setBeds(beds.map((b) => (b.n === n ? { ...b, state: 'free', sub: 'Free, clean' } : b)))

  return (
    <>
      <PageHead kicker="Ward 2 · heart patients · first floor" title="Ward and beds" right={<button type="button" className={btn.secondary + ' h-10! text-sm'} onClick={() => setAdmitInfo(!admitInfo)} aria-expanded={admitInfo}>Admit a patient</button>} />
      {admitInfo && <Note>Ngozi Obi from Emergency bay 1 is waiting for a bed. Dr Okafor asks for it; you get her care plan when the bed manager gives one.</Note>}
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel label="Beds">
          <div className="flex flex-wrap gap-4">{LEGEND.map(([k, l]) => <span key={k} className="sub flex items-center gap-1.5 text-xs"><span className={`h-3 w-4 rounded ${STYLE[k]}`} />{l}</span>)}</div>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {beds.map((b) => (
              <li key={b.n}>
                <button type="button" aria-pressed={sel === b.n} onClick={() => setSel(b.n)} className={`flex h-24 w-full flex-col justify-between rounded-2xl p-3 text-left ${STYLE[b.state]} ${sel === b.n ? 'outline-3 outline-offset-2 outline-ink' : ''}`}>
                  <span className="text-xs font-semibold opacity-80">Bed {b.n}</span>
                  <span className="text-sm font-semibold">{b.who ?? b.sub}</span>
                  {b.who && <span className="text-xs opacity-85">{b.sub}</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="sub text-sm" role="status">{used} in use · {free} free · {beds.length - used - free} cleaning</p>
        </Panel>

        {bed.n === 4 ? (
          <Panel label="Halima Yusuf">
            <p className="sub text-sm">Bed 4 · day 3 · Dr Okafor</p>
            <p className="font-display text-2xl font-bold">Halima Yusuf</p>
            <p className="sub text-sm">63 · heart failure · reads Hausa</p>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[#FCE9DC] p-3"><p className="text-xs font-semibold text-[#8A3F0E]">Pulse, every 4 hours</p><p className="font-mono text-lg">{pulses[pulses.length - 1]} now</p></div>
              <div className="rounded-2xl bg-desk p-3"><p className="sub text-xs font-semibold">Fluids in / out today</p><p className="font-mono text-lg">900 / 650<span className="text-sm"> ml</span></p></div>
              <div className="rounded-2xl bg-desk p-3"><p className="sub text-xs font-semibold">Weight</p><p className="font-mono text-lg">71 kg <span className="text-sm text-[#8A3F0E]">+1</span></p></div>
            </div>
            <div aria-label={`Pulse at each check: ${pulses.join(', ')}`} role="img" className="flex h-20 items-end gap-2">
              {pulses.map((p, i) => <span key={i} className="flex flex-1 flex-col items-center gap-1"><span className="font-mono text-[11px]">{p}</span><span className={`w-full rounded-t ${p > 100 ? 'bg-kola' : 'bg-teal'}`} style={{ height: `${(p - 60) * 1.2}px` }} /></span>)}
            </div>
            <Note tone="kola">Pulse has gone up at every check. Tell Dr Okafor if it's over 100 at 12:00.</Note>
            <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => e.preventDefault()}>
              <label className="flex flex-col gap-1 text-sm font-semibold">Take obs now: pulse
                <input inputMode="numeric" className="w-28 rounded-xl border-[1.5px] border-line bg-white px-3 py-2.5 font-mono" value={obs} onChange={(e) => setObs(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="per min" />
              </label>
              <button type="button" className={`${told ? btn.done : btn.primary} flex-1`} onClick={async () => { if (told || await confirm({ title: 'Tell the doctor?', body: 'Dr Okafor gets a message about this patient.', yes: 'Tell her' })) { setTold(!told) } }}>{told ? '✓ Dr Okafor told · she replies in 10 min' : 'Tell the doctor'}</button>
            </form>
            {Number(obs) > 100 && !told && <p role="status" className="text-sm font-semibold text-[#8A3F0E]">Over 100. Tell Dr Okafor now.</p>}
          </Panel>
        ) : (
          <Panel label={`Bed ${bed.n}`}>
            <Title>Bed {bed.n}</Title>
            {bed.who ? (
              <>
                <p className="font-display text-2xl font-bold">{bed.who}</p>
                <p className="sub">{bed.sub}</p>
                <Pill tone={bed.state === 'watch' ? 'kola' : 'safe'}>{bed.state === 'watch' ? 'Watch' : 'Stable'}</Pill>
                {bed.id === 'rukayat' && <Note>Dr Okafor signs her discharge. Her family picks her up at 17:00.</Note>}
              </>
            ) : bed.state === 'cleaning' ? (
              <>
                <p>Needs cleaning since Rukayat's last patient left.</p>
                <button type="button" className={btn.primary} onClick={async () => { if (await confirm({ title: 'Mark this bed clean?', body: 'It goes back to the bed manager as free.', yes: 'Mark clean' })) { cleanBed(bed.n) } }}>Mark clean</button>
              </>
            ) : <p className="sub">Free and clean. The bed manager can give it.</p>}
          </Panel>
        )}
      </div>
    </>
  )
}

const WardPage = () => (isLive ? <WardLive /> : <WardDemo />)

export default WardPage
