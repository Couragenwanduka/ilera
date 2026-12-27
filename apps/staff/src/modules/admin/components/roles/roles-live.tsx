import { ErrorCard, Loading } from '@ilera/ui'
import { Note, PageHead, Panel } from '@/components/ui'
import { useRoles } from '../../hooks/use-admin'

// Who can do what, read from the API. Changing access is a code change, on purpose.
const RolesLive = () => {
  const roles = useRoles()
  if (roles.isPending) return <Loading label="Loading roles" />
  if (roles.isError) return <ErrorCard title="We could not load the roles." body={roles.error.message} />
  const cols = [...new Set(roles.data.flatMap((r) => Object.keys(r.byRole)))]
  return (
    <>
      <PageHead kicker="What each role can see and do" title="Roles and access" />
      <Panel label="Who can do what" className="overflow-hidden p-0!">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead><tr className="sub bg-desk/70 text-left text-xs"><th scope="col" className="px-4 py-3 font-semibold">Can they…</th>{cols.map((c) => <th key={c} scope="col" className="px-3 py-3 font-semibold">{c.charAt(0) + c.slice(1).toLowerCase()}</th>)}</tr></thead>
            <tbody>
              {roles.data.map((r) => (
                <tr key={r.action} className="border-t border-rule align-top">
                  <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{r.action}</span>{r.note && <span className="sub text-xs font-normal">{r.note}</span>}</th>
                  {cols.map((c) => <td key={c} className="px-3 py-3 text-[13px]">{r.byRole[c] ?? '—'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Note>Access is set in the code and checked by the API on every request. To change it, ask the developers.</Note>
    </>
  )
}

export default RolesLive
