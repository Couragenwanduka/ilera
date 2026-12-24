import { Logo } from '@ilera/ui'
import { useState, type FormEvent } from 'react'
import { PATIENT_URL, STAFF_URL, USSD } from './config'
import Hero from './sections/Hero'
import Pricing from './sections/Pricing'
import Rooms from './sections/Rooms'

const BOOK = '#demo'
const NAV: Array<[string, string]> = [['#product', 'Product'], ['#emergencies', 'Emergencies'], ['#patients', 'For patients'], ['#pricing', 'Pricing']]
const EDGES = ['The call drops', 'Nobody knows his name', 'Bus crash, 14 hurt', 'The van breaks down', 'Every ICU is full', 'Maybe a prank', 'Angry crowd at night', 'No internet']
const RULES: Array<[string, string]> = [
  ['Emergency care is never blocked for money.', 'Vans never wait for payment. Bills come later, kindly.'],
  ['A person always decides.', 'The AI shows what it heard and says "check it".'],
  ['Location is shared only during a job.', 'Deleted 24 hours later, in line with the NDPA.'],
  ['Full is never a reason to say no.', 'We take the patient and keep looking for a bed.'],
]
// Greetings shown as they are written in the design.
const HELLO: Array<[string, string]> = [['yo', 'Ẹ káàbọ̀'], ['ig', 'Nnọọ'], ['ha', 'Barka da zuwa'], ['pcm', 'How far?'], ['en', 'Welcome']]
const card = 'flex flex-col gap-3 rounded-3xl p-6'
const tag = 'self-start rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-wider'

const Features = () => (
  <section className="bg-white">
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-16">
      <h2 className="m-0 font-display text-3xl font-bold tracking-tight md:text-4xl">Small things that save real minutes.</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <article className={`${card} bg-[#18233A] text-white lg:row-span-2`}>
          <span className={`${tag} bg-alarm text-white`}>CPR COACH</span>
          <span aria-hidden="true" className="cpr-beat my-4 flex h-24 w-24 items-center justify-center self-center rounded-full bg-alarm text-lg font-bold">Push</span>
          <h3 className="m-0 font-display text-2xl font-bold">Hears "E no dey breathe". Starts coaching in 9 seconds.</h3>
          <p className="m-0 text-[#C8D2E2]">The AI listens to the call in Pidgin or English. The nurse and the caller get the same beat to push to.</p>
        </article>
        <article className={`${card} bg-paper`}>
          <span className={`${tag} bg-mist text-indigo`}>THE VAN IS AN ER</span>
          <h3 className="m-0 font-display text-xl font-bold">The doctor sees his heart before he arrives.</h3>
          <p className="m-0 text-muted">ECG photo and vitals from the van, on 3G.</p>
        </article>
        <article className={`${card} bg-paper`}>
          <span className={`${tag} bg-mist text-indigo`}>THEATRE</span>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm font-semibold"><li className="text-safe-ink">✓ Consent signed</li><li className="text-safe-ink">✓ Blood matched</li><li className="text-amber-ink">! Anaesthetist to see</li></ul>
          <h3 className="m-0 font-display text-xl font-bold">No surgery starts until every check is green.</h3>
          <p className="m-0 text-muted">Money can wait in an emergency. Safety never does.</p>
        </article>
        <article className={`${card} bg-paper`}>
          <span className={`${tag} bg-mist text-indigo`}>NO INTERNET</span>
          <p className="m-0 flex flex-col gap-1.5 text-sm"><span className="self-end rounded-2xl rounded-br-sm bg-indigo px-3 py-1.5 text-white">HELP</span><span className="self-start rounded-2xl rounded-bl-sm bg-white px-3 py-1.5">Van AMB-3 is coming. 14 min. This is free.</span></p>
          <h3 className="m-0 font-display text-xl font-bold">Works by SMS and USSD on any phone.</h3>
          <p className="m-0 text-muted">One bar is enough to call a van.</p>
        </article>
        <article className={`${card} bg-paper`}>
          <span className={`${tag} bg-mist text-indigo`}>LANGUAGES</span>
          <p className="m-0 flex flex-wrap gap-1.5">{HELLO.map(([l, w]) => <span key={l} lang={l} className="rounded-full bg-white px-3 py-1 text-sm font-semibold">{w}</span>)}</p>
          <h3 className="m-0 font-display text-xl font-bold">Speaks like your patients do.</h3>
          <p className="m-0 text-muted">Pidgin, Yoruba, Igbo, Hausa and English.</p>
        </article>
      </div>
    </div>
  </section>
)

const Emergencies = () => (
  <section id="emergencies" className="bg-[#0E1624] text-white">
    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2">
      <div className="flex flex-col gap-4">
        <span className="font-mono text-xs tracking-widest text-[#FF8A80]">EMERGENCIES</span>
        <h2 className="m-0 font-display text-3xl font-bold tracking-tight md:text-4xl">Designed for the bad days.</h2>
        <p className="m-0 hidden text-[#C8D2E2] md:block">Real emergencies rarely go to plan. Each of these has its own screen, and one rule the whole team remembers.</p>
        <ol className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
          {EDGES.map((e, i) => <li key={e} className="flex items-center gap-3 rounded-2xl bg-[#18233A] px-4 py-3"><span className="font-mono text-sm text-[#8C9AB4]">{String(i + 1).padStart(2, '0')}</span>{e}</li>)}
        </ol>
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="m-0 font-display text-2xl font-bold">Four rules we never break.</h3>
        {RULES.map(([h, b]) => <p key={h} className="m-0 rounded-2xl border border-[#2C3A52] p-4"><span className="block font-semibold">{h}</span><span className="text-sm text-[#C8D2E2]">{b}</span></p>)}
      </div>
    </div>
  </section>
)

const Patients = () => (
  <section id="patients" className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-2">
    <div className="flex flex-col items-start gap-4">
      <span className="font-mono text-xs tracking-widest text-indigo">FOR PATIENTS</span>
      <h2 className="m-0 font-display text-3xl font-bold tracking-tight md:text-4xl">Book, pay and see your results. In your language.</h2>
      <p className="m-0 text-muted">Free for patients. Your hospital invites you by SMS.</p>
      <p className="m-0 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-xl bg-ink px-4 py-2.5 font-semibold text-white">Get it on Android</span>
        <span className="rounded-xl bg-ink px-4 py-2.5 font-semibold text-white">App Store</span>
        <span className="text-muted">or dial <span className="font-mono">{USSD}</span></span>
      </p>
      <p className="m-0 text-sm text-muted">The phone apps are on the way. <a href={PATIENT_URL} className="font-semibold">Use it in the browser now →</a></p>
    </div>
    <div aria-label="Example patient home screen" className="mx-auto flex w-full max-w-[320px] flex-col gap-3 rounded-[36px] border-8 border-ink bg-paper p-4">
      <p className="m-0 text-[13px] text-muted"><span lang="ig">Ụtụtụ ọma</span> · good morning</p>
      <p className="m-0 font-display text-2xl font-bold">Chiamaka</p>
      <p className="m-0 rounded-2xl bg-indigo p-4 text-white"><span className="block text-xs text-white/70">Next visit</span><span className="font-semibold">Tue 29 Dec</span> · <span className="font-mono">10:30</span></p>
      <p className="m-0 rounded-2xl bg-alarm p-4 font-semibold text-white">I need an ambulance</p>
      <p className="m-0 rounded-2xl bg-white p-4"><span className="block text-xs font-semibold text-safe-ink">Results ready</span><span className="block font-semibold">Your blood sugar is normal.</span><span className="text-xs text-muted">Dr Okafor checked it</span></p>
    </div>
  </section>
)

// Demo only: nothing is sent anywhere.
const BookDemo = () => {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [done, setDone] = useState(false)
  const submit = (e: FormEvent) => { e.preventDefault(); if (name.trim() && phone.trim()) setDone(true) }
  const field = 'h-12 rounded-xl border-0 bg-white px-4 text-ink'
  return (
    <section id="demo" className="bg-indigo-deep text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="m-0 font-display text-3xl font-bold tracking-tight md:text-4xl">Run a hospital? Let us show you.</h2>
          <p className="m-0 hidden text-[#C9D2F5] md:block">30 minutes, on a call or at your hospital. We bring the nurses' questions.</p>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Hospital name<input className={field} value={name} onChange={(e) => { setName(e.target.value); setDone(false) }} autoComplete="organization" required /></label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Your phone<input className={`${field} font-mono`} value={phone} onChange={(e) => { setPhone(e.target.value); setDone(false) }} type="tel" inputMode="tel" autoComplete="tel" required /></label>
          <button type="submit" className={`h-13 rounded-2xl font-semibold ${done ? 'border-[1.5px] border-white text-white' : 'bg-kola text-white'}`}>{done ? '✓ We will call you within a day' : 'Book my demo'}</button>
          <p className="m-0 text-xs text-[#C9D2F5]" role="status">{done ? 'This is a demo page, so nothing was sent.' : ''}</p>
        </form>
      </div>
    </section>
  )
}

const Landing = () => (
  <>
    <header className="sticky top-0 z-10 bg-indigo-deep/95 text-white backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <a href="#top" aria-label="Ìlera, back to the top" className="text-white"><Logo /></a>
        <ul className="m-0 hidden list-none gap-6 p-0 text-sm md:flex">{NAV.map(([h, l]) => <li key={h}><a href={h} className="text-[#C9D2F5] no-underline hover:text-white">{l}</a></li>)}</ul>
        <a href={`${STAFF_URL}/sign-in`} className="ml-auto hidden text-sm font-semibold text-white no-underline md:block">Staff sign in</a>
        <a href={BOOK} className="ml-auto flex h-10 items-center rounded-xl bg-kola px-4 text-sm font-semibold text-white no-underline md:ml-0">Book a demo</a>
      </nav>
    </header>
    <main id="top">
      <Hero book={BOOK} />
      <Rooms />
      <Features />
      <Emergencies />
      <Patients />
      <Pricing book={BOOK} />
      <BookDemo />
    </main>
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-8 text-sm text-muted">
      <Logo tile="#1A2370" dots="#FFFFFF" className="text-ink" /><span>Made in Enugu for Nigerian hospitals</span>
      <span className="ml-auto">Privacy · NDPA notice · Contact</span><span>© 2026</span>
    </footer>
  </>
)

export default Landing
