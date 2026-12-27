import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn, inputCls } from '@/components/styles'
import { Avatar, PageHead, Panel, Switch, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import AddDoctorLive from './add-doctor-live'

const DEPTS: Array<[string, string, number, string[]]> = [['Heart', '3 doctors', 225, ['3A', '3B', '3C', 'Online room']], ['General', '4 doctors', 360, ['1A', '1B', '1C', 'Online room']], ['Children', '3 doctors', 190, ['2A', '2B', 'Online room']], ["Women's health", '2 doctors', 150, ['2C', '2D']], ['Eye', '1 doctor · full', 135, ['4A']]]
const STEPS: Array<[string, string]> = [['Who', 'Name, licence'], ['Department', 'Where he works'], ['Hours', 'When he sees patients'], ['Check and invite', 'Send by SMS']]
const DAYS: Array<[string, string]> = [['Mon', 'Monday'], ['Tue', 'Tuesday'], ['Wed', 'Wednesday'], ['Thu', 'Thursday'], ['Fri', 'Friday']]
const LANGS = ['English', 'Yoruba', 'Hausa', 'Igbo']
const pill = (on: boolean) => `h-10 rounded-full px-3.5 text-sm ${on ? 'bg-accent font-semibold text-white' : 'border border-line bg-white'}`

// Adding a doctor: four short steps, and a preview of how patients will see him.
const AddDoctorDemo = () => {
  const confirm = useConfirm()
  const [step, setStep] = useState(1)
  const [name, setName] = useState('Dr Kunle Afolabi')
  const [spec, setSpec] = useState('Cardiology')
  const [phone, setPhone] = useState('0803 000 0000')
  const [mdcn, setMdcn] = useState('MDCN/R/48213')
  const [langs, setLangs] = useState<Record<string, boolean>>({ English: true, Yoruba: true })
  const [dept, setDept] = useState('Heart')
  const [room, setRoom] = useState('3C')
  const [days, setDays] = useState<Record<string, boolean>>({ Mon: true, Wed: true, Thu: true })
  const [online, setOnline] = useState(true)
  const [sent, setSent] = useState(false)
  const d = DEPTS.find((x) => x[0] === dept)!
  const r = d[3].includes(room) ? room : d[3][0]
  const onDays = DAYS.filter(([k]) => days[k]).map(([k]) => k)
  const ls = LANGS.filter((l) => langs[l])
  const where = `${dept}${r === 'Online room' ? ' · online room' : ` · Room ${r}`}`
  const visits = Math.round(d[2] + onDays.length * 16 + (online ? 10 : 0))
  const go = (n: number) => { setStep(n); setSent(false) }
  const roomNote = r === '3C' ? 'Room 3C is free on Mondays and Wednesdays. On Thursdays it is shared with Dr Bello.' : r === 'Online room' ? 'Online room only: he will not see patients in person.' : `Room ${r} is used most mornings. Check the rota for clashes.`
  const wait = dept === 'Heart' ? '2 patients waiting for a Heart follow-up can get his first free slots.' : dept === 'Eye' ? 'Eye is full until March. 9 patients on the waiting list can get his first slots.' : 'His free slots open for booking the day he signs in.'

  return (
    <>
      <nav className="text-sm"><Link to="/admin/staff" className="font-semibold text-accent">← Staff</Link></nav>
      <PageHead kicker={`Departments · ${dept}`} title="Add a doctor" />
      <div className="grid gap-5 xl:grid-cols-[220px_1fr_300px]">
        <ol className="flex flex-col gap-1.5" aria-label="Steps">
          {STEPS.map(([t, s], i) => { const n = i + 1, cur = n === step, done = n < step; return (
            <li key={t}><button type="button" aria-current={cur ? 'step' : undefined} onClick={() => go(n)} className={`flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left ${cur ? 'bg-accent text-white' : 'bg-white'}`}>
              <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-[13px] font-bold ${cur ? 'bg-kola text-[#12142B]' : done ? 'bg-accent-soft text-accent' : 'border-[1.5px] border-line text-muted'}`}>{done ? '✓' : n}</span>
              <span className="flex flex-col"><span className="text-sm font-semibold">{t}</span><span className={`text-xs ${cur ? 'text-white/75' : 'sub'}`}>{s}</span></span>
            </button></li>
          ) })}
        </ol>
        <Panel label={STEPS[step - 1][0]}>
          {step === 1 && (<>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Full name<input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Speciality<input className={inputCls} value={spec} onChange={(e) => setSpec(e.target.value)} /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Phone, for the invite<input className={inputCls} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">MDCN licence number<input className={`${inputCls} font-mono`} value={mdcn} onChange={(e) => setMdcn(e.target.value)} /><span className="sub font-normal">Check the licence on the register before you send the invite.</span></label>
            <p className="text-sm font-semibold">Languages he speaks with patients</p>
            <div className="flex flex-wrap gap-2">{LANGS.map((l) => <button key={l} type="button" aria-pressed={!!langs[l]} className={pill(!!langs[l])} onClick={() => setLangs({ ...langs, [l]: !langs[l] })}>{langs[l] ? '✓' : '+'} {l}</button>)}</div>
            <p className="sub text-[13px]">Patients who read these get matched to him first.</p>
          </>)}
          {step === 2 && (<>
            <Title>Department</Title>
            <div role="radiogroup" aria-label="Department" className="grid grid-cols-2 gap-2 lg:grid-cols-3">
              {DEPTS.map(([n, s]) => <button key={n} type="button" role="radio" aria-checked={dept === n} onClick={() => setDept(n)} className={`flex flex-col rounded-2xl px-3.5 py-3 text-left ${dept === n ? 'bg-accent text-white' : 'border border-line bg-white'}`}><span className="font-semibold">{n}</span><span className={`text-[13px] ${dept === n ? 'text-white/80' : 'sub'}`}>{s}</span></button>)}
            </div>
            <Title>Room</Title>
            <div role="radiogroup" aria-label="Room" className="flex flex-wrap gap-2">{d[3].map((x) => <button key={x} type="button" role="radio" aria-checked={r === x} className={pill(r === x)} onClick={() => setRoom(x)}>{x === 'Online room' ? x : `Room ${x}`}</button>)}</div>
            <p className="sub text-[13px]">{roomNote}</p>
          </>)}
          {step === 3 && (<>
            <Title>Days in clinic · 08:00 to 17:00</Title>
            <div className="flex flex-col gap-3">{DAYS.map(([k, n]) => <Switch key={k} on={!!days[k]} onChange={(v) => setDays({ ...days, [k]: v })} label={n} hint={days[k] ? 'In clinic, 30 min visits' : 'Not in clinic'} />)}</div>
            <div className="border-t border-rule pt-3"><Switch on={online} onChange={setOnline} label="Online visits in the afternoon" hint="Video or voice, from the online room" /></div>
          </>)}
          {step === 4 && (<>
            <dl className="flex flex-col divide-y divide-rule text-sm">
              {[['Doctor', `${name} · ${spec}`], ['Department', where], ['Days', onDays.length ? onDays.join(', ') : 'None yet'], ['Online visits', online ? 'Afternoons' : 'No'], ['Languages', ls.length ? ls.join(', ') : 'None chosen']].map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2.5"><dt className="sub">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}
            </dl>
            <p className="sub text-[13px]">Access comes from the Doctor role: records and prescribing. Set in Roles and access.</p>
            {sent && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Invite sent by SMS. He shows in Staff as "not joined" until he signs in.</p>}
          </>)}
          <div className="mt-2 flex gap-2">
            <button type="button" className={`${btn.secondary} flex-1 ${step === 1 ? 'invisible' : ''}`} onClick={() => go(step - 1)}>Back</button>
            <button type="button" className={`${step === 4 && sent ? btn.done : btn.primary} flex-[1.6]`} onClick={async () => { if (step < 4 || sent || await confirm({ title: 'Send the invite?', body: 'The doctor gets an SMS to set up their account.', yes: 'Send invite' })) { if (step < 4) go(step + 1); else setSent(!sent) } }}>{step < 4 ? 'Next' : sent ? '✓ Invite sent' : 'Send invite'}</button>
          </div>
        </Panel>
        <div className="flex flex-col gap-4 self-start">
          <Panel label="How patients will see him">
            <p className="sub text-xs font-semibold">How patients will see him when they book</p>
            <div className="flex items-center gap-3"><Avatar ini={name.replace('Dr ', '').split(' ').map((w) => w[0]).join('').slice(0, 2)} kind="doctor" size={44} /><span className="flex flex-col"><span className="font-semibold">{name}</span><span className="sub text-[13px]">{spec} · {where}</span></span></div>
            <p className="text-sm">Speaks {ls.length ? ls.join(', ') : '—'}</p>
            <p className="sub text-sm">{onDays.length ? onDays.join(' · ') : 'No days yet'}</p>
            {online && <span className="self-start rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">Online visits</span>}
          </Panel>
          <Panel label={`${dept} after this`}>
            <p className="sub text-xs font-semibold">{dept} after this</p>
            <dl className="grid grid-cols-2 gap-2 text-sm"><div><dt className="sub text-xs">Doctors</dt><dd className="font-display text-2xl font-bold">{parseInt(d[1]) + 1}</dd></div><div><dt className="sub text-xs">Visits a week, about</dt><dd className="font-display text-2xl font-bold">{visits}</dd></div></dl>
            <p className="text-[13px]">{wait}</p>
          </Panel>
        </div>
      </div>
    </>
  )
}

const AddDoctorPage = () => (isLive ? <AddDoctorLive /> : <AddDoctorDemo />)

export default AddDoctorPage
