import CallView from '../shared/CallView'

// The doctor's call with the pharmacist about Bola's prescription.
const CallPage = () => (
  <CallView c={{
    who: 'Sani Garba', short: 'Sani', ini: 'SG', kind: 'pharmacy', where: 'Pharmacist · ground floor', meIni: 'AO',
    about: 'RX-3390 · Bola Adeyemi', aboutSub: 'Amoxicillin 500 mg is on hold: penicillin allergy.',
    agreed: 'Azithromycin 500 mg, once a day, 3 days', note: 'Sani called about the allergy clash. Changed to azithromycin.',
    patientFirst: 'Bola', back: '/messages', invite: { ini: 'AL', name: 'Dr Amina Lawal, on call' },
  }} />
)

export default CallPage
