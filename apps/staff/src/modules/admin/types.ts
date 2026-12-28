export type Clinic = { name: string; doctors: number; booked: number; capacity: number }
export type Issue = { kind: string; text: string; day: string | null; count: number }
export type Overview = {
  day: string; booked: number; arrived: number; seen: number; mayNotCome: number; staffNotJoined: number
  bookedByHour: Record<string, number>; arrivedByHour: Record<string, number>; clinics: Clinic[]; issues: Issue[]
}
export type VisitRow = {
  appointmentId: string; day: string; time: string; patientId: string; patient: string; hospitalNumber: string; doctorId: string; doctor: string
  department: string; status: string; visitStatus: string | null; clash: boolean; inTimeOff: boolean; mayNotCome: boolean
}
export type Account = { id: string; name: string; hospitalNumber: string; phoneEnd: string | null; hasApp: boolean; joined: string | null; lastVisit: string | null }
export type Accounts = { total: number; joinedThisWeek: number; withoutApp: number; accounts: Account[] }
export type Rule = { action: string; note: string | null; byRole: Record<string, string> }
export type ActivityKind = 'RECORDS' | 'MEDICINE' | 'ACCESS' | 'OTHER'
export type ActivityLine = {
  id: number; at: string; who: string | null; role: string | null; what: string; method: string; path: string; status: number
  patient: string | null; hospitalNumber: string | null; from: string | null; kind: ActivityKind
}
export type ActivityDay = { day: string; total: number; byHour: number[]; lines: ActivityLine[] }
export type StaffRole = 'DOCTOR' | 'NURSE' | 'PHARMACIST' | 'CREW' | 'LAB' | 'ADMIN'
export type Person = {
  role: StaffRole; id: string; staffNumber: string | null; name: string; unit: string | null; active: boolean; joined: boolean
  setupCodeUntil: string | null; today: string | null
}
export type Directory = { people: Person[]; byRole: Record<string, number>; notJoined: number }
export type NewPerson = { firstName: string; lastName: string; role: StaffRole; unit: string; email: string; phone: string }
export type SetupCode = { staffNumber: string; code: string; expiresAt: string }
export type Department = { id: string; name: string; code: string; location: string; departmentHead: string; phoneNumber: string; email: string; description: string }
export type NewDepartment = Omit<Department, 'id'>
export type NewDoctor = {
  firstName: string; lastName: string; email: string; phoneNumber: string; address: string; gender: 'Male' | 'Female' | 'Other'; dateOfBirth: string
  password: string; specialization: string; licenseNumber: string; department: string; qualifications: string; graduationYear: string
  joiningDate: string; startTime: string; endTime: string
}
export type DeskLink = { holderId: string; memberId: string; relation: string; note: string }
export type FamilyLink = {
  id: string; personId: string; name: string; hospitalNumber: string; relation: string; status: string
  askedAt: string; answeredAt: string | null; stay: string | null; ambulanceOnTheWay: boolean
}

export type Closure = { id: string; theatreId: string | null; theatre: string; from: string; to: string; reason: string; setBy: string | null; setAt: string }
export type NewClosure = { theatreId: string | null; from: string; to: string; reason: string }
export type OnCallDoctor = { id: string; name: string; specialization: string | null }
export type OnCallRota = { hours: string; nights: Array<{ date: string; doctors: OnCallDoctor[] }>; doctors: OnCallDoctor[] }
