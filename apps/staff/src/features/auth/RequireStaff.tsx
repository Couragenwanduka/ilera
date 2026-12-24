import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { homeFor, type Role, useStaff } from '../../lib/session'

// Signed in, and in the right part of the app for your job.
const RequireStaff = ({ role, children }: { role: Role; children: ReactNode }) => {
  const staff = useStaff()
  if (!staff) return <Navigate to="/sign-in" replace />
  if (staff.role !== role) return <Navigate to={homeFor(staff.role)} replace />
  return children
}

export default RequireStaff
