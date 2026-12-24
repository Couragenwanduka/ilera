import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { useStaff } from '../../lib/session'

const RequireStaff = ({ children }: { children: ReactNode }) => (useStaff() ? children : <Navigate to="/sign-in" replace />)

export default RequireStaff
