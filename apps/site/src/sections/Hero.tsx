import { Adire } from '@ilera/ui'
import Person from './Person'
import { PEOPLE } from './cast'

type Mark = 'due' | 'ok' | 'free' | 'red'
// The board at the nurses' station, as the demo ward has it.
const BEDS: Array<[string, string, string, Mark]> = [
  ['Bed 1', 'Emeka Nwosu', 'Dressing 11:30', 'due'],
  ['Bed 3', 'Halima Yusuf', 'Obs every 4 hours', 'due'],
  ['Bed 4', 'Rukayat Sule', 'Going home today', 'ok'],
  ['Bed 5', 'Free', 'Clean, ready', 'free'],
  ['Line 1', 'Emergency call', 'Nurse Funke', 'red'],
]
const MARK: Record<Mark, [string, string]> = {
  due: ['bg-amber text-amber-ink', 'Due'],
  ok: ['bg-safe text-safe-ink', 'OK'],
  free: ['bg-mist text-indigo', 'Free'],
  red: ['bg-alarm text-white', 'RED'],
}

// Each step moves the clock on a minute and ticks off the next job, then the loop starts again.
const WardBoard = ({ only }: { only?: number[] }) => {
  // A still picture of the board: nothing in the opening section moves.
  const done = new Map<number, string>([[0, 'Done 10:41']])
  return (
    <section aria-label="Example ward board" className="flex min-w-0 flex-col gap-2 rounded-3xl border border-line bg-white p-4 text-ink shadow-[0_18px_40px_-12px_rgba(18,20,43,0.35)] sm:p-5">
      <p className="m-0 flex items-baseline justify-between gap-3">
        <span className="font-display text-lg font-bold whitespace-nowrap">Ward 2 · Heart</span>
        <span className="flex items-center gap-1.5 font-mono text-xs whitespace-nowrap text-muted"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-safe-ink" />Live · Thu 10:42</span>
      </p>
      <ul className="m-0 flex list-none flex-col p-0">
        {BEDS.map(([bed, who, what, m], i) => {
          if (only && !only.includes(i)) return null
          const d = done.get(i)
          const [cls, label] = d ? MARK.ok : MARK[m]
          return (
            <li key={bed} className="flex items-center gap-3 border-t border-line py-2">
              <span className="w-14 flex-none font-mono text-sm text-muted">{bed}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={`truncate font-semibold ${m === 'free' ? 'text-muted' : ''}`}>{who}</span>
                <span className={`truncate text-sm ${d ? 'text-safe-ink' : 'text-muted'}`}>{d ? `✓ ${d}` : what}</span>
              </span>
              <span className={`flex-none rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{d ? 'Done' : label}</span>
            </li>
          )
        })}
      </ul>
      <p className="m-0 border-t border-line pt-3 text-sm text-muted">Nurse in charge: Funke Ade · Night: Kemi Balogun at <span className="font-mono">19:00</span></p>
    </section>
  )
}

const Hero = ({ talk }: { talk: string }) => (
  <section className="relative overflow-hidden bg-indigo-deep text-white">
    <Adire color="#2B3690" size={96} opacity={0.7} />
    <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 lg:px-8 py-14 lg:grid-cols-[1fr_1.05fr] md:py-20">
      <div className="flex min-w-0 flex-col items-start gap-5">
        <span className="font-mono text-xs tracking-widest text-[#C9D2F5]">FOR HOSPITALS AND CLINICS IN NIGERIA</span>
        <h1 className="m-0 font-display text-[40px] leading-[1.12] font-bold text-white md:text-[60px]">Built for the ward, the theatre and the night shift.</h1>
        <p className="m-0 max-w-[48ch] text-lg text-[#C9D2F5]">Booking, wards, pharmacy, theatre and ambulances in one calm system. In Pidgin, Yoruba, Igbo and Hausa. Even when the network is down.</p>
        <div className="flex flex-wrap items-center gap-4">
          <a href={talk} className="flex h-13 items-center rounded-2xl bg-kola px-6 font-semibold text-white no-underline">Talk to us</a>
          <a href="#day" className="font-semibold text-white">Walk through a day →</a>
        </div>
        <p className="m-0 flex items-center gap-3 text-sm text-[#C9D2F5]">
          <span className="flex">{(['funke', 'okafor', 'sani', 'chidi'] as const).map((k, i) => <span key={k} className={`rounded-full ring-3 ring-indigo-deep ${i ? '-ml-3' : ''}`}><Person look={PEOPLE[k].look} size={40} /></span>)}</span>
          On shift now: Funke, Dr Okafor, Sani and Chidi
        </p>
      </div>
      <div className="relative min-w-0 pb-4 lg:pb-0">
        <img src="/photos/ward-nurse.jpg" width={1600} height={1067} alt="A nurse checks a young boy on a children's ward while his father sits beside the bed"
          className="h-[300px] w-full rounded-3xl object-cover ring-1 ring-white/10 object-left sm:h-[420px] lg:h-[520px]" />
        <div className="relative -mt-20 mx-3 sm:mx-8 lg:absolute lg:-bottom-10 lg:-left-8 lg:m-0 lg:w-[300px]"><WardBoard only={[0, 1, 4]} /></div>
      </div>
    </div>
  </section>
)

export default Hero
