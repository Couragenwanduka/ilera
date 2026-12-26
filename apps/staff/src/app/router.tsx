import { createBrowserRouter } from 'react-router'
import Shell from '../components/Shell'
import RequireStaff from '../features/auth/RequireStaff'
import SignInPage from '../features/auth/SignInPage'
import AdmitPage from '../features/doctor/AdmitPage'
import BookSurgeryPage from '../features/doctor/BookSurgeryPage'
import CallPage from '../features/doctor/CallPage'
import CallLive from '../features/shared/live/CallLive'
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
import AdminOverviewPage from '../features/admin/OverviewPage'
import AdminMoneyPage from '../features/admin/MoneyPage'
import AdminStaffPage from '../features/admin/StaffPage'
import AdminAddDoctorPage from '../features/admin/AddDoctorPage'
import AdminPatientsPage from '../features/admin/PatientsPage'
import AdminDepartmentsPage from '../features/admin/DepartmentsPage'
import AdminBedsPage from '../features/admin/BedsPage'
import AdminReleasePage from '../features/admin/ReleasePage'
import AdminVisitsPage from '../features/admin/VisitsPage'
import AdminStockPage from '../features/admin/StockPage'
import AdminAlertsPage from '../features/admin/AlertsPage'
import AdminModelsPage from '../features/admin/ModelsPage'
import AdminPartnersPage from '../features/admin/PartnersPage'
import AdminFleetPage from '../features/admin/FleetPage'
import AdminRolesPage from '../features/admin/RolesPage'
import AdminActivityPage from '../features/admin/ActivityPage'
import CrewShell from '../features/crew/CrewShell'
import CrewJobPage from '../features/crew/JobPage'
import CrewSceneRiskPage from '../features/crew/SceneRiskPage'
import NotFound from '../features/NotFound'
import PartnerArrivalPage from '../features/partner/ArrivalPage'
import PharmacyCallPage from '../features/pharmacy/CallPage'
import PharmacyCollectPage from '../features/pharmacy/CollectPage'
import PharmacyExpiryPage from '../features/pharmacy/ExpiryPage'
import PharmacyMessagesPage from '../features/pharmacy/MessagesPage'
import PharmacyQueuePage from '../features/pharmacy/QueuePage'
import PharmacyRestockPage from '../features/pharmacy/RestockPage'
import PharmacySafetyPage from '../features/pharmacy/SafetyPage'
import PharmacyStockPage from '../features/pharmacy/StockPage'
import NurseCallInPage from '../features/nurse/CallInPage'
import NurseCallPage from '../features/nurse/CallPage'
import NurseCheckinPage from '../features/nurse/CheckinPage'
import NurseDispatchPage from '../features/nurse/DispatchPage'
import NurseEdgePage from '../features/nurse/EdgePage'
import NurseEmergencyPage from '../features/nurse/EmergencyPage'
import NurseHandoverPage from '../features/nurse/HandoverPage'
import NurseLookBackPage from '../features/nurse/LookBackPage'
import NurseMedicinesPage from '../features/nurse/MedicinesPage'
import NurseMessagesPage from '../features/nurse/MessagesPage'
import NurseNewEmergencyPage from '../features/nurse/NewEmergencyPage'
import NurseOnTheWayPage from '../features/nurse/OnTheWayPage'
import NurseShiftPage from '../features/nurse/ShiftPage'
import NurseTheatrePrepPage from '../features/nurse/TheatrePrepPage'
import NurseVitalsPage from '../features/nurse/VitalsPage'
import NurseWardPage from '../features/nurse/WardPage'

export const router = createBrowserRouter([
  { path: '/sign-in', element: <SignInPage /> },
  // Public: partners open it from their link, with no staff sign-in.
  { path: '/er', element: <PartnerArrivalPage /> },
  {
    element: <RequireStaff role="Doctor"><Shell /></RequireStaff>,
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
      { path: '/messages/call/:callId', element: <CallLive /> },
      { path: '/emergency', element: <EmergencyPage /> },
      { path: '/emergency/paged', element: <PagedPage /> },
      { path: '/emergency/van', element: <VanLinkPage /> },
      { path: '/admit', element: <AdmitPage /> },
      { path: '/discharge', element: <DischargePage /> },
      { path: '/theatre', element: <TheatrePage /> },
      { path: '/theatre/book', element: <BookSurgeryPage /> },
      { path: '/record-death', element: <DeathPage /> },
    ],
  },
  {
    path: '/nurse',
    element: <RequireStaff role="Nurse"><Shell /></RequireStaff>,
    children: [
      { index: true, element: <NurseShiftPage /> },
      { path: 'check-in', element: <NurseCheckinPage /> },
      { path: 'on-the-way', element: <NurseOnTheWayPage /> },
      { path: 'vitals', element: <NurseVitalsPage /> },
      { path: 'ward', element: <NurseWardPage /> },
      { path: 'medicines', element: <NurseMedicinesPage /> },
      { path: 'handover', element: <NurseHandoverPage /> },
      { path: 'messages', element: <NurseMessagesPage /> },
      { path: 'messages/call', element: <NurseCallPage /> },
      { path: 'messages/call/:callId', element: <CallLive /> },
      { path: 'emergency', element: <NurseEmergencyPage /> },
      { path: 'emergency/new', element: <NurseNewEmergencyPage /> },
      { path: 'theatre-prep', element: <NurseTheatrePrepPage /> },
      { path: 'ambulance', element: <NurseDispatchPage /> },
      { path: 'ambulance/call', element: <NurseCallInPage /> },
      { path: 'ambulance/look-back', element: <NurseLookBackPage /> },
      { path: 'ambulance/:kind', element: <NurseEdgePage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/pharmacy',
    element: <RequireStaff role="Pharmacist"><Shell /></RequireStaff>,
    children: [
      { index: true, element: <PharmacyQueuePage /> },
      { path: 'safety', element: <PharmacySafetyPage /> },
      { path: 'collect', element: <PharmacyCollectPage /> },
      { path: 'stock', element: <PharmacyStockPage /> },
      { path: 'restock', element: <PharmacyRestockPage /> },
      { path: 'expiry', element: <PharmacyExpiryPage /> },
      { path: 'messages', element: <PharmacyMessagesPage /> },
      { path: 'messages/call', element: <PharmacyCallPage /> },
      { path: 'messages/call/:callId', element: <CallLive /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/admin',
    element: <RequireStaff role="Admin"><Shell /></RequireStaff>,
    children: [
      { index: true, element: <AdminOverviewPage /> },
      { path: 'money', element: <AdminMoneyPage /> },
      { path: 'staff', element: <AdminStaffPage /> },
      { path: 'staff/add', element: <AdminAddDoctorPage /> },
      { path: 'patients', element: <AdminPatientsPage /> },
      { path: 'departments', element: <AdminDepartmentsPage /> },
      { path: 'beds', element: <AdminBedsPage /> },
      { path: 'beds/release', element: <AdminReleasePage /> },
      { path: 'visits', element: <AdminVisitsPage /> },
      { path: 'stock', element: <AdminStockPage /> },
      { path: 'alerts', element: <AdminAlertsPage /> },
      { path: 'models', element: <AdminModelsPage /> },
      { path: 'partners', element: <AdminPartnersPage /> },
      { path: 'fleet', element: <AdminFleetPage /> },
      { path: 'roles', element: <AdminRolesPage /> },
      { path: 'activity', element: <AdminActivityPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/crew',
    element: <RequireStaff role="Crew"><CrewShell /></RequireStaff>,
    children: [
      { index: true, element: <CrewJobPage /> },
      { path: 'scene-risk', element: <CrewSceneRiskPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '*', element: <RequireStaff role="Doctor"><Shell /></RequireStaff>, children: [{ path: '*', element: <NotFound /> }] },
])
