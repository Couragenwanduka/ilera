import type { ReactNode } from 'react'
import { createBrowserRouter } from 'react-router'
import AmbulancePage from '../features/ambulance/AmbulancePage'
import TripPage from '../features/ambulance/TripPage'
import OnTheWayPage from '../features/arriving/OnTheWayPage'
import RequireAuth from '../features/auth/RequireAuth'
import SignInPage from '../features/auth/SignInPage'
import BillPage from '../features/billing/BillPage'
import PayPage from '../features/billing/PayPage'
import ReceiptPage from '../features/billing/ReceiptPage'
import BookDepartmentPage from '../features/booking/BookDepartmentPage'
import BookTimePage from '../features/booking/BookTimePage'
import VisitPage from '../features/booking/VisitPage'
import ConsentPage from '../features/family/ConsentPage'
import FamilyPage from '../features/family/FamilyPage'
import FollowAmbulancePage from '../features/family/FollowAmbulancePage'
import LossPage from '../features/family/LossPage'
import StayPage from '../features/family/StayPage'
import MedicinePage from '../features/health/MedicinePage'
import ResultPage from '../features/health/ResultPage'
import ResultsPage from '../features/health/ResultsPage'
import HomePage from '../features/home/HomePage'
import MePage from '../features/me/MePage'
import NoInternetPage from '../features/offline/NoInternetPage'
import OnlineGate from '../features/offline/OnlineGate'
import OnlineVisitPage from '../features/visits/OnlineVisitPage'
import VisitsPage from '../features/visits/VisitsPage'
import MessagesPage from '../features/messages/MessagesPage'
import ThreadPage from '../features/messages/ThreadPage'
import NotFound from './NotFound'

const signedIn = (path: string, element: ReactNode) => ({ path, element: <RequireAuth><OnlineGate>{element}</OnlineGate></RequireAuth> })

export const router = createBrowserRouter([
  { path: '/sign-in', element: <SignInPage /> },
  signedIn('/', <HomePage />),
  signedIn('/book', <BookDepartmentPage />),
  signedIn('/book/:departmentId', <BookTimePage />),
  signedIn('/visits', <VisitsPage />),
  signedIn('/messages', <MessagesPage />),
  signedIn('/messages/:id', <ThreadPage />),
  signedIn('/visits/:id', <VisitPage />),
  signedIn('/visits/:id/online', <OnlineVisitPage />),
  signedIn('/visits/:id/on-the-way', <OnTheWayPage />),
  signedIn('/results', <ResultsPage />),
  signedIn('/results/:id', <ResultPage />),
  signedIn('/medicine', <MedicinePage />),
  signedIn('/bill', <BillPage />),
  signedIn('/bill/pay', <PayPage />),
  signedIn('/bill/receipt/:id', <ReceiptPage />),
  signedIn('/family', <FamilyPage />),
  signedIn('/family/:id/stay', <StayPage />),
  signedIn('/family/:id/consent', <ConsentPage />),
  signedIn('/family/:id/trip', <TripPage />),
  signedIn('/family/:id/ambulance', <FollowAmbulancePage />),
  signedIn('/ambulance', <AmbulancePage />),
  signedIn('/ambulance/no-internet', <NoInternetPage />),
  signedIn('/me', <MePage />),
  signedIn('/moments/after-a-death', <LossPage />),
  { path: '*', element: <NotFound /> },
])
