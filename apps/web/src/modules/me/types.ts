export type Profile = {
  firstName: string; lastName: string; hospitalNumber: string | null; dateOfBirth: string; phoneNumber: string; address: string
  emergencyContactName: string; emergencyContactPhone: string; emergencyContactRelationship: string
  language: string; hmo: string | null; reminders: boolean
}
export type ProfileChange = Pick<Profile, 'phoneNumber' | 'address' | 'emergencyContactName' | 'emergencyContactPhone' | 'emergencyContactRelationship' | 'language' | 'reminders'> & { hmo: string | null }
