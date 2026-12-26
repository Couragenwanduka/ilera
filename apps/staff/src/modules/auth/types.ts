

// Shapes returned by the Spring Boot API (apps/api, VisitViews and StaffLogin).
export type ApiRole = 'ROLE_DOCTOR' | 'ROLE_NURSE' | 'ROLE_PHARMACIST' | 'ROLE_CREW' | 'ROLE_ADMIN'

export type StaffLoginResponse = {
  token: string
  role: ApiRole
  staff: { id: string; firstName: string; lastName: string; role: ApiRole; staffNumber: string; unit: string }
}
