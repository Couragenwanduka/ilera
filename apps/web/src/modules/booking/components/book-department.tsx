import { Link } from 'react-router'
import Screen from '@/components/screen'
import { ErrorCard, Loading } from '@ilera/ui'
import DepartmentIcon from './department-icon'
import { useDepartments } from '../hooks/use-booking'

const BookDepartmentPage = () => {
  const departments = useDepartments()
  return (
    <Screen title="Who do you need?" tabs>
      <p className="m-0 text-sm text-muted">Not sure? Pick General doctor.</p>
      {departments.isPending && <Loading label="Loading departments" />}
      {departments.isError && (
        <ErrorCard title="We could not load the departments." body={departments.error.message}
          action={<button type="button" onClick={() => departments.refetch()} className="mt-1 h-11 rounded-xl bg-indigo font-semibold text-white">Try again</button>} />
      )}
      {departments.isSuccess && (
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
          {departments.data.map((d) => (
            <li key={d.id}>
              <Link to={`/book/${d.id}`} className="flex h-full min-h-[120px] flex-col justify-between gap-3 rounded-3xl bg-white p-4 text-ink no-underline ring-indigo hover:ring-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mist text-indigo"><DepartmentIcon code={d.code} /></span>
                <span className="flex flex-col">
                  <span className="text-[15px] font-semibold">{d.name}</span>
                  <span className="text-xs text-muted">{d.location}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-auto mb-0 rounded-2xl bg-alarm-soft px-4 py-3 text-sm text-alarm">
        Emergency? Do not book. Call <a href="tel:112" className="font-bold text-alarm">112</a>.
      </p>
    </Screen>
  )
}

export default BookDepartmentPage
