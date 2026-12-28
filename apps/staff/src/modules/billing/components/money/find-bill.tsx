import { useState } from 'react'
import { Panel, Title } from '@/components/ui'
import { PatientPicker, type PatientSummary } from '@/modules/records'
import DeskPayment from '../desk-payment'

// Any patient's bill, for discounts, deposits and money given back.
const FindBill = () => {
  const [patient, setPatient] = useState<PatientSummary | null>(null)
  return (
    <Panel label="A patient's bill">
      <Title>A patient's bill</Title>
      <PatientPicker today={[]} patient={patient} onPick={setPatient} />
      {patient && <DeskPayment key={patient.id} patientId={patient.id} firstName={patient.name.split(' ')[0]} admin note="Discounts and money given back need a reason. The bill never holds a patient." />}
    </Panel>
  )
}

export default FindBill
