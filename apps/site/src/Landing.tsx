import { Adire, Logo } from '@ilera/ui'
import { useEffect, useState, type FormEvent } from 'react'
import { PATIENT_URL, STAFF_URL, USSD } from './config'
import Day from './sections/Day'
import Hero from './sections/Hero'
import People from './sections/People'
import Start from './sections/Start'

const TALK = '#talk'
const NAV: Array<[string, string]> = [['#day', 'A day on the ward'], ['#emergencies', 'Emergencies'], ['#patients', 'For patients'], ['#start', 'Getting started']]
const EDGES = ['The call drops', 'Nobody knows his name', 'Bus crash, 14 hurt', 'The van breaks down', 'Every ICU is full', 'Maybe a prank', 'Angry crowd at night', 'No internet']
const RULES: Array<[string, string]> = [
  ['Emergency care is never blocked for money.', 'Vans never wait for payment. Bills come later, kindly.'],
  ['A person always decides.', 'The AI shows what it heard and says "check it".'],
  ['Location is shared only during a job.', 'Deleted 24 hours later, in line with the NDPA.'],
  ['Full is never a reason to say no.', 'We take the patient and keep looking for a bed.'],
]
// Greetings shown as they are written in the design.
const HELLO: Array<[string, string]> = [['yo', 'Ẹ káàbọ̀'], ['ig', 'Nnọọ'], ['ha', 'Barka da zuwa'], ['pcm', 'How far?'], ['en', 'Welcome']]

const Emergencies = () => (
  <section id="emergencies" className="relative overflow-hidden bg-[#0E1624] text-white">
    <Adire color="#18233A" size={96} opacity={0.8} />
    <div className="relative mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 lg:px-8 py-16 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        <span className="font-mono text-xs tracking-widest text-[#FF8A80]">EMERGENCIES</span>
        <h2 className="m-0 font-display text-3xl font-bold md:text-4xl">Designed for the bad days.</h2>
        <p className="m-0 text-[#C8D2E2]">Real emergencies rarely go to plan. Each of these has its own screen, and one rule the whole team remembers.</p>
        <ol className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
          {EDGES.map((e, i) => <li key={e} className="flex items-center gap-3 rounded-2xl bg-[#18233A] px-4 py-3"><span className="font-mono text-sm text-[#8C9AB4]">{String(i + 1).padStart(2, '0')}</span>{e}</li>)}
        </ol>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="m-0 font-display text-2xl font-bold">Four rules we never break.</h3>
        {RULES.map(([h, b]) => <p key={h} className="m-0 rounded-2xl border border-[#2C3A52] bg-[#0E1624] p-4"><span className="block font-semibold">{h}</span><span className="text-sm text-[#C8D2E2]">{b}</span></p>)}
      </div>
    </div>
  </section>
)

const Patients = () => (
  <section id="patients" className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-5 lg:px-8 py-16 md:grid-cols-2">
    <div className="flex min-w-0 flex-col items-start gap-4">
      <span className="font-mono text-xs tracking-widest text-indigo">FOR PATIENTS AND FAMILIES</span>
      <h2 className="m-0 font-display text-3xl font-bold md:text-4xl">Book, pay and see your results. In your language.</h2>
      <p className="m-0 flex flex-wrap gap-1.5">{HELLO.map(([l, w]) => <span key={l} lang={l} className="rounded-full border border-line bg-white px-3 py-1 text-sm font-semibold">{w}</span>)}</p>
      <p className="m-0 text-muted">Free for patients. Your hospital invites you by SMS. No smartphone? Dial <span className="font-mono">{USSD}</span> on any phone.</p>
      <p className="m-0 text-sm text-muted">The phone apps are on the way. <a href={PATIENT_URL} className="font-semibold text-indigo">Use it in the browser now →</a></p>
      <img src="/photos/newborn.jpg" width={1600} height={1170} alt="A nurse settles a newborn baby in a hospital nursery" loading="lazy" className="mt-2 h-56 w-full rounded-3xl object-cover object-[60%_center]" />
    </div>
    <div aria-label="Example patient home screen" className="mx-auto flex aspect-[9/19] w-full max-w-[300px] flex-col gap-3 overflow-hidden rounded-[44px] border-[10px] border-ink bg-paper px-4 pt-2 pb-3">
      <p aria-hidden="true" className="m-0 flex items-center justify-between px-2 text-[11px] font-semibold"><span className="font-mono">10:42</span><span className="h-5 w-20 rounded-full bg-ink" /><span>4G</span></p>
      <p className="m-0 mt-2 text-[13px] text-muted"><span lang="ig">Ụtụtụ ọma</span> · good morning</p>
      <p className="m-0 font-display text-2xl font-bold">Chiamaka</p>
      <p className="relative m-0 overflow-hidden rounded-2xl bg-indigo p-4 text-white"><Adire color="#3846A8" opacity={0.6} /><span className="relative block text-xs text-white/70">Next visit</span><span className="relative font-semibold">Tue 29 Dec</span> <span className="relative">·</span> <span className="relative font-mono">10:30</span></p>
      <p className="m-0 rounded-2xl bg-alarm p-4 font-semibold text-white">I need an ambulance</p>
      <p className="m-0 rounded-2xl bg-white p-4"><span className="block text-xs font-semibold text-safe-ink">Results ready</span><span className="block font-semibold">Your blood sugar is normal.</span><span className="text-xs text-muted">Dr Okafor checked it</span></p>
      <p className="m-0 grid grid-cols-2 gap-3">
        <span className="flex items-center gap-2.5 rounded-2xl bg-[#FCE9DC] p-3 font-display font-bold"><span aria-hidden="true" className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-kola text-lg leading-none text-white">+</span>Book a visit</span>
        <span className="flex flex-col rounded-2xl bg-indigo p-3 text-white"><span className="text-sm font-semibold">₦14,000 to pay</span><span className="text-[11px] text-white/70">ECG test and medicines</span></span>
      </p>
      <p aria-hidden="true" className="m-0 mt-auto grid grid-cols-4 rounded-2xl bg-white py-2 text-center text-[11px] font-semibold text-muted">
        {['Home', 'Book', 'Visits', 'Me'].map((t) => <span key={t} className={t === 'Home' ? 'text-indigo' : ''}><span className={`mx-auto mb-1 block h-1.5 w-1.5 rounded-full ${t === 'Home' ? 'bg-indigo' : 'bg-line'}`} />{t}</span>)}
      </p>
    </div>
  </section>
)

// Demo only: nothing is sent anywhere.
const TalkToUs = () => {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [done, setDone] = useState(false)
  const submit = (e: FormEvent) => { e.preventDefault(); if (name.trim() && phone.trim()) setDone(true) }
  const field = 'h-12 rounded-xl border-0 bg-white px-4 text-ink'
  return (
    <section id="talk" className="relative overflow-hidden bg-indigo-deep text-white">
      <Adire color="#2B3690" size={96} opacity={0.7} />
      <div className="relative mx-auto grid max-w-7xl grid-cols-1 gap-8 px-5 lg:px-8 py-16 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <h2 className="m-0 font-display text-3xl font-bold md:text-4xl">Run a hospital? Come and see it on a ward.</h2>
          <p className="m-0 text-[#C9D2F5]">30 minutes, on a call or at your hospital. We bring the nurses' questions.</p>
        </div>
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Hospital name<input className={field} value={name} onChange={(e) => { setName(e.target.value); setDone(false) }} autoComplete="organization" required /></label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Your phone<input className={`${field} font-mono`} value={phone} onChange={(e) => { setPhone(e.target.value); setDone(false) }} type="tel" inputMode="tel" autoComplete="tel" required /></label>
          <button type="submit" className={`h-13 rounded-2xl font-semibold ${done ? 'border-[1.5px] border-white text-white' : 'bg-white text-indigo-deep'}`}>{done ? '✓ We will call you within a day' : 'Ask us to call you'}</button>
          <p className="m-0 text-xs text-[#C9D2F5]" role="status">{done ? 'This is a demo page, so nothing was sent.' : ''}</p>
        </form>
      </div>
    </section>
  )
}

// White at the top of the page, indigo once the page has scrolled.
const TopBar = () => {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 8)
    check()
    window.addEventListener('scroll', check, { passive: true })
    return () => window.removeEventListener('scroll', check)
  }, [])
  return (
    <header className={`sticky top-0 z-10 border-b backdrop-blur transition-colors duration-300 ${scrolled ? 'border-white/10 bg-indigo-deep/95 text-white' : 'border-line bg-white text-ink'}`}>
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 lg:px-8">
        <a href="#top" aria-label="Ìlera, back to the top" className="text-inherit">{scrolled ? <Logo /> : <Logo tile="#1A2370" dots="#FFFFFF" />}</a>
        <ul className="m-0 hidden list-none gap-6 p-0 text-sm lg:flex">{NAV.map(([h, l]) => <li key={h}><a href={h} className={`no-underline ${scrolled ? 'text-[#C9D2F5] hover:text-white' : 'text-muted hover:text-ink'}`}>{l}</a></li>)}</ul>
        <a href={`${STAFF_URL}/sign-in`} className="ml-auto hidden text-sm font-semibold text-inherit no-underline md:block">Staff sign in</a>
        <a href={TALK} className="ml-auto flex h-10 items-center rounded-xl bg-kola px-4 text-sm font-semibold text-white no-underline md:ml-0">Talk to us</a>
      </nav>
    </header>
  )
}

const Landing = () => (
  <>
    <TopBar />
    <main id="top">
      <Hero talk={TALK} />
      <People />
      <Day />
      <Emergencies />
      <Patients />
      <Start talk={TALK} />
      <TalkToUs />
    </main>
    <footer className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5 lg:px-8 py-8 text-sm text-muted">
      <Logo tile="#1A2370" dots="#FFFFFF" className="text-ink" /><span>Made in Enugu for Nigerian hospitals</span>
      <span className="ml-auto">Follows the Nigeria Data Protection Act</span><a href={TALK} className="font-semibold text-indigo">Contact</a><span>© 2026</span>
      <span className="w-full text-xs">Photos on Pexels by Speak Media Uganda, RDNE Stock project, Taiye Salawu and Shedrack Salami.</span>
    </footer>
  </>
)

export default Landing
