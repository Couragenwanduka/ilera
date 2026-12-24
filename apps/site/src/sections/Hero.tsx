import { useState } from 'react'

const PIDGIN = 'Press am hard and fast. No stop until the ambulance people take over.'
const ENGLISH = 'Press hard and fast. Do not stop until the ambulance crew takes over.'
const TICKS = ['Works with SMS and USSD', 'NHIA and HMO claims', 'Nigeria Data Protection Act', 'Runs on 3G', '5 languages']

// A drawn sketch of Enugu, not a real map.
const HeroMap = () => (
  <svg viewBox="0 0 420 260" className="w-full rounded-3xl bg-[#18233A]" role="img" aria-label="Sketch of Enugu: AMB-2 heading to Tunde, AMB-3 taking a back road around a flood">
    <rect x="20" y="210" width="70" height="26" rx="8" fill="#22304A" /><text x="55" y="227" textAnchor="middle" fontSize="11" fill="#8C9AB4">Park</text>
    {[['M0 170 L420 150', 'Ogui Rd', 14, 160], ['M150 0 L180 260', 'Zik Ave', 186, 28], ['M20 50 C140 90 260 60 420 110', 'Abakpa Rd', 318, 70], ['M40 250 L420 20', 'Expressway to Ituku-Ozalla', 236, 128]].map(([d, n, x, y]) => (
      <g key={n as string}><path d={d as string} fill="none" stroke="#2C3A52" strokeWidth="9" strokeLinecap="round" /><text x={x as number} y={y as number} fontSize="10" fill="#8C9AB4">{n}</text></g>
    ))}
    <ellipse cx="300" cy="186" rx="34" ry="16" fill="#3846A8" opacity="0.45" /><text x="300" y="190" textAnchor="middle" fontSize="10" fill="#C9D2F5">Flooded</text>
    <path d="M250 150 C220 154 196 160 176 164" fill="none" stroke="#2EC4A6" strokeWidth="4" strokeDasharray="7 6" strokeLinecap="round" />
    <circle cx="172" cy="165" r="15" fill="#FF5A4E" opacity="0.3" /><circle cx="172" cy="165" r="6" fill="#FF5A4E" /><text x="150" y="146" fontSize="11" fontWeight="600" fill="#FFFFFF">Tunde</text>
    <rect x="232" y="138" width="46" height="22" rx="6" fill="#FFFFFF" /><text x="255" y="153" textAnchor="middle" fontSize="10" fontWeight="700" fill="#12142B">AMB-2</text>
  </svg>
)

const Hero = ({ book }: { book: string }) => {
  const [english, setEnglish] = useState(false)
  return (
    <section className="bg-indigo-deep text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.05fr_1fr] md:py-20">
        <div className="flex flex-col items-start gap-5">
          <span className="rounded-full bg-white/10 px-3 py-1 text-[13px] font-semibold text-[#C9D2F5]"><span className="hidden sm:inline">Now taking </span>10 pilot hospitals<span className="hidden sm:inline"> in the South-East</span><span className="sm:hidden"> wanted</span></span>
          <h1 className="m-0 font-display text-[42px] leading-[1.02] font-bold tracking-tight md:text-[64px]">Hospital software that works in Nigeria.</h1>
          <p className="m-0 max-w-[46ch] text-lg text-[#C9D2F5]">Booking, wards, pharmacy, theatre and ambulances in one calm system. In Pidgin, Yoruba, Igbo and Hausa. Even when the network is down.</p>
          <div className="flex flex-wrap gap-3">
            <a href={book} className="flex h-13 items-center rounded-2xl bg-kola px-6 font-semibold text-white no-underline">Book a demo</a>
            <a href="#product" className="flex h-13 items-center rounded-2xl border border-white/25 px-6 font-semibold text-white no-underline">See it in 2 minutes</a>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="hidden sm:block"><HeroMap /></div>
          <div className="hidden gap-3 sm:grid sm:grid-cols-2">
            <p className="m-0 rounded-2xl bg-[#18233A] p-3.5 text-sm"><span className="block font-semibold">Tunde Adeyemi, 71</span><span className="text-[#FF8A80]">Not breathing · CPR coached</span></p>
            <p className="m-0 rounded-2xl bg-[#18233A] p-3.5 text-sm"><span className="block font-semibold">Woman in labour, 25</span><span className="text-[#C9D2F5]">AMB-3 · back road, +4 min</span></p>
          </div>
          <section aria-label="The CPR coach on a call" className="flex items-center gap-3 rounded-3xl bg-white p-4 text-ink sm:gap-4 sm:p-5">
            <span className="flex flex-col items-center"><span className="font-display text-4xl font-bold">26</span><span className="max-w-[9ch] text-center text-[11px] leading-tight text-muted">minutes since the pain started</span></span>
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-muted">Nurse Funke is on the line</span>
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className="cpr-beat flex h-12 w-12 flex-none items-center justify-center rounded-full bg-alarm text-sm font-bold text-white">Push</span>
                <span className="text-sm font-semibold">with the beat</span>
              </span>
              <span className="text-[15px]" lang={english ? 'en' : 'pcm'}>{english ? ENGLISH : PIDGIN}</span>
              <span className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" className="text-[13px] font-semibold text-indigo" onClick={() => setEnglish(!english)}>{english ? 'Show in Pidgin' : 'Show in English'}</button>
                <span className="rounded-full bg-safe px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-safe-ink">Van in 6 min</span>
              </span>
            </span>
          </section>
        </div>
      </div>
      <ul className="m-0 flex list-none flex-wrap justify-center gap-x-6 gap-y-2 border-t border-white/10 px-5 py-5 text-sm text-[#C9D2F5]">
        {TICKS.map((t) => <li key={t}><span aria-hidden="true" className="mr-1.5 text-[#2EC4A6]">✓</span>{t}</li>)}
      </ul>
    </section>
  )
}

export default Hero
