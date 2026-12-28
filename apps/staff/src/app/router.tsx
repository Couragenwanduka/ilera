import { createBrowserRouter } from 'react-router'
import Shell from '@/components/app-shell/app-shell'
import { RequireStaff, SignInPage } from '@/modules/auth'
import { AdmitPage, BedsPage, CupboardPage, DischargePage, WardMedsPage, HandoverPage, MedicineRoundPage, ObsPage, WardPage } from '@/modules/ward'
import { BookSurgeryPage, TheatreDayPage, TheatrePrepPage } from '@/modules/theatre'
import { CallLive, DoctorCallPage, NurseCallPage, PharmacyCallPage } from '@/modules/calls'
import { DeathCertificatePage, DeathNoticePage, RecordDeathPage, ReleaseBodyPage } from '@/modules/death'
import { AlertSettingsPage, DoctorEmergencyPage, NewEmergencyPage, NurseEmergencyPage, PagedPage, PartnerArrivalPage, PartnersPage } from '@/modules/emergency'
import { DoctorMessagesPage, NurseMessagesPage, PharmacyMessagesPage } from '@/modules/messages'
import { CheckInPage, DayVisitsPage, OnlineVisitsPage, OnTheWayPage, VisitNotePage, VitalsPage } from '@/modules/visits'
import { BenchPage, OrdersPage, ResultsPage } from '@/modules/lab'
import { PatientAccountsPage, PatientRecordPage, PatientsListPage } from '@/modules/records'
import { ReferralsPage } from '@/modules/referrals'
import { SchedulePage } from '@/modules/schedule'
import { AdminOverviewPage, DoctorTodayPage, NurseShiftPage } from '@/modules/home'
import { CallInPage, CrewJobPage, CrewShell, DispatchPage, EdgeCasePage, FleetPage, HospitalsPage, LookBackPage, SceneRiskPage, VanLinkPage } from '@/modules/ambulance'
import { MoneyPage } from '@/modules/billing'
import { ActivityPage, AddDoctorPage, DepartmentsPage, FamilyLinksPage, RolesPage, StaffListPage, TheatreOnCallPage } from '@/modules/admin'
import { AdminStockPage, CollectPage, ExpiryPage, QueuePage, RestockPage, SafetyPage, StockPage } from '@/modules/pharmacy'
import { ModelsPage } from '@/modules/models'
import NotFound from '@/components/not-found'

export const router = createBrowserRouter([
  { path: '/sign-in', element: <SignInPage /> },
  // Public: partners open it from their link, with no staff sign-in.
  { path: '/er', element: <PartnerArrivalPage /> },
  {
    element: <RequireStaff role="Doctor"><Shell /></RequireStaff>,
    children: [
      { path: '/', element: <DoctorTodayPage /> },
      { path: '/schedule', element: <SchedulePage /> },
      { path: '/patients', element: <PatientsListPage /> },
      { path: '/patients/:id', element: <PatientRecordPage /> },
      { path: '/patients/:id/note', element: <VisitNotePage /> },
      { path: '/online', element: <OnlineVisitsPage /> },
      { path: '/on-the-way', element: <OnTheWayPage /> },
      { path: '/results', element: <ResultsPage /> },
      { path: '/orders', element: <OrdersPage /> },
      { path: '/referrals', element: <ReferralsPage /> },
      { path: '/messages', element: <DoctorMessagesPage /> },
      { path: '/messages/call', element: <DoctorCallPage /> },
      { path: '/messages/call/:callId', element: <CallLive /> },
      { path: '/emergency', element: <DoctorEmergencyPage /> },
      { path: '/emergency/paged', element: <PagedPage /> },
      { path: '/emergency/van', element: <VanLinkPage /> },
      { path: '/admit', element: <AdmitPage /> },
      { path: '/discharge', element: <DischargePage /> },
      { path: '/ward-meds', element: <WardMedsPage /> },
      { path: '/theatre', element: <TheatreDayPage /> },
      { path: '/theatre/book', element: <BookSurgeryPage /> },
      { path: '/record-death', element: <RecordDeathPage /> },
      { path: '/death-notice/:id', element: <DeathNoticePage /> },
      { path: '/death-certificate/:id', element: <DeathCertificatePage /> },
    ],
  },
  {
    path: '/nurse',
    element: <RequireStaff role="Nurse"><Shell /></RequireStaff>,
    children: [
      { index: true, element: <NurseShiftPage /> },
      { path: 'check-in', element: <CheckInPage /> },
      { path: 'on-the-way', element: <OnTheWayPage /> },
      { path: 'vitals', element: <VitalsPage /> },
      { path: 'ward', element: <WardPage /> },
      { path: 'obs', element: <ObsPage /> },
      { path: 'medicines', element: <MedicineRoundPage /> },
      { path: 'cupboard', element: <CupboardPage /> },
      { path: 'handover', element: <HandoverPage /> },
      { path: 'messages', element: <NurseMessagesPage /> },
      { path: 'messages/call', element: <NurseCallPage /> },
      { path: 'messages/call/:callId', element: <CallLive /> },
      { path: 'emergency', element: <NurseEmergencyPage /> },
      { path: 'emergency/new', element: <NewEmergencyPage /> },
      { path: 'theatre-prep', element: <TheatrePrepPage /> },
      { path: 'ambulance', element: <DispatchPage /> },
      { path: 'ambulance/call', element: <CallInPage /> },
      { path: 'ambulance/look-back', element: <LookBackPage /> },
      { path: 'ambulance/:kind', element: <EdgeCasePage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/pharmacy',
    element: <RequireStaff role="Pharmacist"><Shell /></RequireStaff>,
    children: [
      { index: true, element: <QueuePage /> },
      { path: 'safety', element: <SafetyPage /> },
      { path: 'collect', element: <CollectPage /> },
      { path: 'stock', element: <StockPage /> },
      { path: 'restock', element: <RestockPage /> },
      { path: 'expiry', element: <ExpiryPage /> },
      { path: 'cupboards', element: <CupboardPage pharmacy /> },
      { path: 'messages', element: <PharmacyMessagesPage /> },
      { path: 'messages/call', element: <PharmacyCallPage /> },
      { path: 'messages/call/:callId', element: <CallLive /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/lab',
    element: <RequireStaff role="Lab"><Shell /></RequireStaff>,
    children: [
      { index: true, element: <BenchPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/admin',
    element: <RequireStaff role="Admin"><Shell /></RequireStaff>,
    children: [
      { index: true, element: <AdminOverviewPage /> },
      { path: 'money', element: <MoneyPage /> },
      { path: 'staff', element: <StaffListPage /> },
      { path: 'staff/add', element: <AddDoctorPage /> },
      { path: 'patients', element: <PatientAccountsPage /> },
      { path: 'family-links', element: <FamilyLinksPage /> },
      { path: 'departments', element: <DepartmentsPage /> },
      { path: 'beds', element: <BedsPage /> },
      { path: 'beds/release', element: <ReleaseBodyPage /> },
      { path: 'death-notice/:id', element: <DeathNoticePage /> },
      { path: 'death-certificate/:id', element: <DeathCertificatePage /> },
      { path: 'visits', element: <DayVisitsPage /> },
      { path: 'stock', element: <AdminStockPage /> },
      { path: 'alerts', element: <AlertSettingsPage /> },
      { path: 'models', element: <ModelsPage /> },
      { path: 'partners', element: <PartnersPage /> },
      { path: 'fleet', element: <FleetPage /> },
      { path: 'theatres', element: <TheatreOnCallPage /> },
      { path: 'hospitals', element: <HospitalsPage /> },
      { path: 'roles', element: <RolesPage /> },
      { path: 'activity', element: <ActivityPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/crew',
    element: <RequireStaff role="Crew"><CrewShell /></RequireStaff>,
    children: [
      { index: true, element: <CrewJobPage /> },
      { path: 'scene-risk', element: <SceneRiskPage /> },
      { path: 'call/:callId', element: <CallLive /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '*', element: <RequireStaff role="Doctor"><Shell /></RequireStaff>, children: [{ path: '*', element: <NotFound /> }] },
])
