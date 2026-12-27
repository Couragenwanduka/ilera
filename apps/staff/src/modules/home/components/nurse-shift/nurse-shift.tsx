import { Link } from 'react-router'
import { Avatar, PageHead, Panel, Pill, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { dayLabel, NOW } from '@/lib/time'
import { isLive } from '@/lib/config'
import ShiftLive from './nurse-shift-live'

const STATS = [
  { n: '4', l: 'waiting for vitals', to: '/nurse/vitals', hot: true },
  { n: '14 min', l: 'longest wait now', to: '/nurse/vitals' },
  { n: '3 / 12', l: 'Ward 2 beds in use', to: '/nurse/ward' },
  { n: '12:00', l: 'next medicine round', to: '/nurse/medicines' },
]
const WAITING = [{ ini: 'KO', label: 'Kelechi · see first', hot: true }, { ini: 'IM', label: 'Ibrahim · 8 min' }, { ini: 'FO', label: 'Femi · 14 min' }, { ini: 'GE', label: 'Grace · 2 min' }]
const ROOMS = [
  { where: 'Vitals bay 1', who: 'Bola Adeyemi', sub: 'With you · 4 min', tone: 'teal' },
  { where: 'Vitals bay 2', who: 'Free', sub: '', tone: 'free' },
  { where: 'Room 3B · Dr Okafor', who: 'Chiamaka Eze', sub: 'since 10:31', tone: 'busy' },
  { where: 'Room 3A · Dr Nwachukwu', who: 'Tunde Bakare', sub: 'since 10:20', tone: 'busy' },
  { where: 'Room 3C', who: 'Being cleaned', sub: '', tone: 'clean' },
  { where: 'Ward 2', who: '3 patients', sub: "Halima's obs due 12:00", tone: 'busy' },
]
const TONE: Record<string, string> = { teal: 'bg-teal-soft', free: 'border-[1.5px] border-dashed border-line', busy: 'bg-desk', clean: 'bg-[#FCE9DC]' }
const NEXT = [
  { at: 'now', who: 'Kelechi', what: 'ECG, Dr Okafor asked', to: '/nurse/messages' },
  { at: '11:30', who: 'Emeka', what: 'change dressing, Ward 2', to: '/nurse/ward' },
  { at: '12:00', who: 'Medicine round', what: '3 patients, 6 doses', to: '/nurse/medicines' },
  { at: '12:00', who: 'Halima', what: 'obs every 4 hours', to: '/nurse/ward' },
  { at: '12:30', who: 'Ibrahim', what: 'blood sugar before lunch', to: '/nurse/handover' },
]

const ShiftDemo = () => (
  <>
    <PageHead kicker={<>{dayLabel()} · <span className="font-mono">{NOW}</span> · Heart clinic, ground floor</>} title="Good morning, Nurse Funke."
      right={<Link to="/nurse/check-in" className={btn.primary}>Check someone in</Link>} />
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {STATS.map((s) => (
        <Link key={s.l} to={s.to} className="panel flex flex-col p-4 hover:ring-2 hover:ring-teal/30">
          <span className={`font-display text-3xl font-bold ${s.hot ? 'text-kola' : ''}`}>{s.n}</span><span className="sub text-sm">{s.l}</span>
        </Link>
      ))}
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
      <Panel label="Who is where">
        <Title right={<span className="sub text-xs">Updates as people move</span>}>Who is where</Title>
        <div className="flex flex-col gap-2 rounded-2xl bg-desk p-3.5">
          <p className="sub text-xs font-semibold">Waiting area</p>
          <ul className="flex flex-wrap gap-2">
            {WAITING.map((w) => (
              <li key={w.ini} className={`flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-semibold ${w.hot ? 'bg-[#FCE9DC] text-[#8A3F0E]' : 'bg-white'}`}><Avatar ini={w.ini} size={26} />{w.label}</li>
            ))}
          </ul>
          <p className="sub text-[13px]">Aisha Bello is online at 12:00, not here.</p>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ROOMS.map((r) => (
            <li key={r.where} className={`flex flex-col rounded-2xl p-3.5 ${TONE[r.tone]}`}>
              <span className="sub text-xs font-semibold">{r.where}</span>
              <span className="text-[15px] font-semibold">{r.who}</span>
              {r.sub && <span className="sub text-[13px]">{r.sub}</span>}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel label="Next 2 hours">
        <Title right={<Link to="/nurse/handover" className="text-sm font-semibold text-teal">All tasks</Link>}>Next 2 hours</Title>
        <ol className="flex flex-col">
          {NEXT.map((n) => (
            <li key={n.at + n.who}>
              <Link to={n.to} className="flex items-baseline gap-3 border-b border-rule py-2.5 last:border-0">
                <span className={`w-12 flex-none font-mono text-sm ${n.at === 'now' ? 'font-semibold text-kola' : ''}`}>{n.at}</span>
                <span className="text-[15px]"><span className="font-semibold">{n.who}</span> <span className="sub">· {n.what}</span></span>
              </Link>
            </li>
          ))}
        </ol>
        <Link to="/nurse/theatre-prep" className="flex items-center justify-between rounded-2xl bg-[#FCE9DC] p-3.5 text-[#6B300A]">
          <span className="flex flex-col"><span className="font-semibold">Halima goes to theatre at 16:00</span><span className="text-[13px]">5 of 6 checks done</span></span>
          <Pill tone="kola">Prep</Pill>
        </Link>
      </Panel>
    </div>
  </>
)

const ShiftPage = () => (isLive ? <ShiftLive /> : <ShiftDemo />)

export default ShiftPage
