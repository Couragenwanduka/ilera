import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { useAddDoctor, useDepartmentList, useSetupCode } from '../../hooks/use-admin'
import type { NewDoctor, SetupCode } from '../../types'
import SetupCodeNote from '../setup-code-note'

// Doctors sign in to the staff app with their staff number and a PIN they choose.
// The older email-and-password field still needs a value, so it gets a long random one nobody sees.
const randomPassword = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('')
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())

const EMPTY: Omit<NewDoctor, 'password'> = {
  firstName: '', lastName: '', email: '', phoneNumber: '', address: '', gender: 'Female', dateOfBirth: '', specialization: '', licenseNumber: '',
  department: '', qualifications: '', graduationYear: '', joiningDate: today(), startTime: '08:00', endTime: '16:00',
}

const AddDoctorLive = () => {
  const depts = useDepartmentList()
  const add = useAddDoctor()
  const code = useSetupCode()
  const [f, setF] = useState(EMPTY)
  const [done, setDone] = useState<{ name: string; s: SetupCode } | null>(null)
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const field = (k: keyof typeof EMPTY, label: string, type = 'text', extra: Record<string, string | number> = {}) => (
    <label className="flex flex-col gap-1 text-sm font-semibold">{label}<input type={type} className={inputCls} value={f[k]} onChange={set(k)} required {...extra} /></label>
  )
  const submit = (e: FormEvent) => {
    e.preventDefault()
    add.mutate({ ...f, phoneNumber: f.phoneNumber.replace(/[\s-]/g, ''), password: randomPassword() }, {
      onSuccess: (d) => code.mutate({ role: 'DOCTOR', id: d.id }, { onSuccess: (s) => { setDone({ name: `Dr ${f.firstName} ${f.lastName}`, s }); setF(EMPTY) } }),
    })
  }

  return (
    <>
      <nav className="text-sm"><Link to="/admin/staff" className="font-semibold text-accent">← Staff</Link></nav>
      <PageHead kicker="They choose their own PIN with a one-time code" title="Add a doctor" />
      {done && <SetupCodeNote s={done.s} name={done.name} />}
      <form onSubmit={submit} className="grid gap-5 xl:grid-cols-2">
        <Panel label="Who">
          <Title>Who</Title>
          <div className="grid gap-3 sm:grid-cols-2">
            {field('firstName', 'First name', 'text', { minLength: 2, maxLength: 50 })}
            {field('lastName', 'Last name', 'text', { minLength: 2, maxLength: 50 })}
            {field('email', 'Email', 'email')}
            {field('phoneNumber', 'Phone', 'tel')}
            {field('dateOfBirth', 'Date of birth', 'date')}
            <label className="flex flex-col gap-1 text-sm font-semibold">Sex
              <select className={inputCls} value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value as NewDoctor['gender'] })}>{['Female', 'Male', 'Other'].map((g) => <option key={g}>{g}</option>)}</select>
            </label>
            <div className="sm:col-span-2">{field('address', 'Address')}</div>
          </div>
        </Panel>
        <Panel label="Work">
          <Title>Work</Title>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">Department
              <select className={inputCls} value={f.department} onChange={set('department')} required>
                <option value="">Pick one</option>
                {depts.data?.map((d) => <option key={d.id}>{d.name}</option>)}
              </select>
            </label>
            {field('specialization', 'Speciality')}
            {field('licenseNumber', 'MDCN licence number')}
            {field('qualifications', 'Qualifications', 'text', { placeholder: 'e.g. MBBS, FWACP' })}
            {field('graduationYear', 'Graduated', 'date')}
            {field('joiningDate', 'Joined', 'date', { max: today() })}
            {field('startTime', 'Clinic starts', 'time')}
            {field('endTime', 'Clinic ends', 'time')}
          </div>
        </Panel>
        <div className="flex flex-col gap-2 xl:col-span-2">
          {(add.error ?? code.error) && <Note tone="alarm">{(add.error ?? code.error)!.message}</Note>}
          <button type="submit" className={btn.primary} disabled={add.isPending || code.isPending}>{add.isPending || code.isPending ? 'Adding…' : 'Add the doctor and make a setup code'}</button>
        </div>
      </form>
    </>
  )
}

export default AddDoctorLive
