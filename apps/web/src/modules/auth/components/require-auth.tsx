import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useSession } from '../hooks/use-session'

const RequireAuth = ({ children }: { children: ReactNode }) => {
  const session = useSession()
  const location = useLocation()
  if (!session) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />
  return children
}

export default RequireAuth
