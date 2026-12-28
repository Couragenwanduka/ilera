import type { ReactNode } from 'react'
import { createBrowserRouter } from 'react-router'
import { AmbulancePage, TripPage } from '@/modules/ambulance'
import { OnlineVisitPage, OnTheWayPage, VisitsListPage } from '@/modules/visits'
import { ForgotPasswordPage, RequireAuth, ResetPasswordPage, SignInPage, SignUpPage } from '@/modules/auth'
import { BillPage, PayPage, ReceiptPage } from '@/modules/billing'
import { BookDepartmentPage, BookTimePage, VisitDetailPage } from '@/modules/booking'
import { ConsentPage, FamilyBillPage, FamilyPage, FollowAmbulancePage, LossPage, StayPage } from '@/modules/family'
import { MedicinePage, ResultPage, ResultsPage } from '@/modules/health'
import { HomePage } from '@/modules/home'
import { MePage } from '@/modules/me'
import { NoInternetPage, OnlineGate } from '@/modules/offline'
import { MessagesPage, ThreadPage } from '@/modules/messages'
import NotFound from '@/components/not-found'

const signedIn = (path: string, element: ReactNode) => ({ path, element: <RequireAuth><OnlineGate>{element}</OnlineGate></RequireAuth> })

export const router = createBrowserRouter([
  { path: '/sign-in', element: <SignInPage /> },
  { path: '/sign-up', element: <SignUpPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  signedIn('/', <HomePage />),
  signedIn('/book', <BookDepartmentPage />),
  signedIn('/book/:departmentId', <BookTimePage />),
  signedIn('/visits', <VisitsListPage />),
  signedIn('/messages', <MessagesPage />),
  signedIn('/messages/:id', <ThreadPage />),
  signedIn('/visits/:id', <VisitDetailPage />),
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
  signedIn('/family/:id/bill', <FamilyBillPage />),
  signedIn('/consents', <ConsentPage />),
  signedIn('/consents/:surgeryId', <ConsentPage />),
  signedIn('/family/:id/trip', <TripPage />),
  signedIn('/family/:id/ambulance', <FollowAmbulancePage />),
  signedIn('/ambulance', <AmbulancePage />),
  signedIn('/ambulance/no-internet', <NoInternetPage />),
  signedIn('/me', <MePage />),
  signedIn('/moments/after-a-death', <LossPage />),
  { path: '*', element: <NotFound /> },
])
