import CallView from '../shared/CallView'

// The nurse's call with Dr Okafor about Kelechi's ECG.
const CallPage = () => (
  <CallView c={{
    who: 'Dr Adaeze Okafor', short: 'Dr Okafor', ini: 'AO', kind: 'doctor', where: 'Doctor · Heart · Room 3B', meIni: 'FA',
    about: 'Kelechi Okonkwo · walk-in', aboutSub: 'Chest tight since morning. BP 150/95, pulse 92.',
    agreed: 'ECG done at 10:58, sent to Dr Okafor', note: 'Dr Okafor reviewed the ECG on the call. She will see him at 11:20.',
    patientFirst: 'Kelechi', back: '/nurse/messages', invite: { ini: 'AL', name: 'Dr Amina Lawal, on call' },
  }} />
)

export default CallPage
