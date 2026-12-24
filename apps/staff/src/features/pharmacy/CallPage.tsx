import CallView from '../shared/CallView'

// The pharmacist's call with Dr Okafor about Bola's prescription.
const CallPage = () => (
  <CallView c={{
    who: 'Dr Adaeze Okafor', short: 'Dr Okafor', ini: 'AO', kind: 'doctor', where: 'Doctor · Heart · Room 3B', meIni: 'SG',
    about: 'RX-3390 · Bola Adeyemi', aboutSub: 'Amoxicillin 500 mg is on hold: penicillin allergy.',
    agreed: 'Azithromycin 500 mg, once a day, 3 days', note: 'Dr Okafor changed it to azithromycin on the call.',
    patientFirst: 'Bola', back: '/pharmacy/messages', invite: { ini: 'AL', name: 'Dr Amina Lawal, on call' },
  }} />
)

export default CallPage
