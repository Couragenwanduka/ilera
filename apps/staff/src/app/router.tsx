import { createBrowserRouter } from 'react-router'
import Shell from '../components/Shell'
import RequireStaff from '../features/auth/RequireStaff'
import SignInPage from '../features/auth/SignInPage'
import AdmitPage from '../features/doctor/AdmitPage'
import BookSurgeryPage from '../features/doctor/BookSurgeryPage'
import CallPage from '../features/doctor/CallPage'
import DeathPage from '../features/doctor/DeathPage'
import DischargePage from '../features/doctor/DischargePage'
import EmergencyPage from '../features/doctor/EmergencyPage'
import MessagesPage from '../features/doctor/MessagesPage'
import NotePage from '../features/doctor/NotePage'
import OnlinePage from '../features/doctor/OnlinePage'
import OrdersPage from '../features/doctor/OrdersPage'
import PagedPage from '../features/doctor/PagedPage'
import PatientsPage from '../features/doctor/PatientsPage'
import RecordPage from '../features/doctor/RecordPage'
import ReferralsPage from '../features/doctor/ReferralsPage'
import ResultsPage from '../features/doctor/ResultsPage'
import SchedulePage from '../features/doctor/SchedulePage'
import TheatrePage from '../features/doctor/TheatrePage'
import TodayPage from '../features/doctor/TodayPage'
import VanLinkPage from '../features/doctor/VanLinkPage'
import NotFound from '../features/NotFound'

export const router = createBrowserRouter([
  { path: '/sign-in', element: <SignInPage /> },
  {
    element: <RequireStaff><Shell /></RequireStaff>,
    children: [
      { path: '/', element: <TodayPage /> },
      { path: '/schedule', element: <SchedulePage /> },
      { path: '/patients', element: <PatientsPage /> },
      { path: '/patients/:id', element: <RecordPage /> },
      { path: '/patients/:id/note', element: <NotePage /> },
      { path: '/online', element: <OnlinePage /> },
      { path: '/results', element: <ResultsPage /> },
      { path: '/orders', element: <OrdersPage /> },
      { path: '/referrals', element: <ReferralsPage /> },
      { path: '/messages', element: <MessagesPage /> },
      { path: '/messages/call', element: <CallPage /> },
      { path: '/emergency', element: <EmergencyPage /> },
      { path: '/emergency/paged', element: <PagedPage /> },
      { path: '/emergency/van', element: <VanLinkPage /> },
      { path: '/admit', element: <AdmitPage /> },
      { path: '/discharge', element: <DischargePage /> },
      { path: '/theatre', element: <TheatrePage /> },
      { path: '/theatre/book', element: <BookSurgeryPage /> },
      { path: '/record-death', element: <DeathPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])
