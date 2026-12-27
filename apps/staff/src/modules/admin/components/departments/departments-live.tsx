import { ErrorCard, Loading } from '@ilera/ui'
import { useState, type FormEvent } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { useAddDepartment, useDepartmentList, useOverview } from '../../hooks/use-admin'
import type { NewDepartment } from '../../types'

const EMPTY: NewDepartment = { name: '', code: '', location: '', departmentHead: '', phoneNumber: '', email: '', description: '' }

const DepartmentsLive = () => {
  const depts = useDepartmentList()
  const today = useOverview()
  const add = useAddDepartment()
  const [f, setF] = useState<NewDepartment | null>(null)
  if (depts.isPending) return <Loading label="Loading departments" />
  if (depts.isError) return <ErrorCard title="We could not load departments." body={depts.error.message} />
  const load = (name: string) => today.data?.clinics.find((c) => c.name.toLowerCase() === name.toLowerCase())
  const submit = (e: FormEvent) => { e.preventDefault(); if (f) add.mutate({ ...f, phoneNumber: f.phoneNumber.replace(/[\s-]/g, '') }, { onSuccess: () => setF(null) }) }
  const input = (k: keyof NewDepartment, label: string, type = 'text') => f && (
    <label className="flex flex-col gap-1 text-sm font-semibold">{label}<input type={type} className={inputCls} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} required /></label>
  )

  return (
    <>
      <PageHead kicker={`${depts.data.length} departments`} title="Departments" right={<button type="button" className={btn.secondary} aria-expanded={!!f} onClick={() => setF(f ? null : EMPTY)}>Add a department</button>} />
      {f && (
        <Panel label="Add a department">
          <Title>Add a department</Title>
          <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
            {input('name', 'Name')}{input('code', 'Short code')}{input('location', 'Where')}
            {input('departmentHead', 'Head')}{input('phoneNumber', 'Phone', 'tel')}{input('email', 'Email', 'email')}
            <div className="md:col-span-3">{input('description', 'What it does')}</div>
            {add.isError && <div className="md:col-span-3"><Note tone="alarm">{add.error.message}</Note></div>}
            <button type="submit" className={`${btn.primary} md:col-span-3`} disabled={add.isPending}>Add</button>
          </form>
        </Panel>
      )}
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {depts.data.map((d) => {
          const c = load(d.name)
          return (
            <li key={d.id} className="panel flex flex-col gap-1 p-4">
              <span className="flex items-baseline justify-between gap-2"><span className="font-display text-lg font-bold">{d.name}</span><span className="sub font-mono text-xs">{d.code}</span></span>
              <span className="sub text-sm">{d.location} · head: {d.departmentHead}</span>
              {c && <span className="text-sm">Today: {c.booked} of {c.capacity} slots · {c.doctors} {c.doctors === 1 ? 'doctor' : 'doctors'}</span>}
              <span className="sub text-[13px]">{d.description}</span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

export default DepartmentsLive
