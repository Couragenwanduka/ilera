import { useParams } from 'react-router'
import { BillView } from '@/modules/billing'
import { useFamily } from '../hooks/use-family'

// The bill of someone the patient acts for. Paying it works like paying their own.
const FamilyBillPage = () => {
  const { id } = useParams()
  const family = useFamily()
  const who = family.data?.iActFor.find((l) => l.personId === id)
  return <BillView key={id} patientId={id} name={who?.name.split(' ')[0]} back="/family" />
}

export default FamilyBillPage
