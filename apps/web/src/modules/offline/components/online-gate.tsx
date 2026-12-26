import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useOnline } from '../../lib/online'
import NoInternetPage from './NoInternetPage'
import OfflinePage from './OfflinePage'

// With no internet, asking for an ambulance falls back to SMS and USSD. Every other page waits.
const OnlineGate = ({ children }: { children: ReactNode }) => {
  const online = useOnline()
  const { pathname } = useLocation()
  if (online) return children
  return pathname.startsWith('/ambulance') ? <NoInternetPage /> : <OfflinePage />
}

export default OnlineGate
