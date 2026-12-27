import { useState } from 'react'
import { isLive } from '@/lib/config'
import { patient } from '@/lib/demo/data'
import type { LabOrder, LabTest } from '../../types'
import BenchLive from './bench-live'
import BenchView from './bench-view'

const TESTS: LabTest[] = [
  { code: 'FBC', name: 'Full blood count', kind: 'BLOOD', items: [{ label: 'Haemoglobin', unit: 'g/dL' }, { label: 'White cells', unit: '×10⁹/L' }, { label: 'Platelets', unit: '×10⁹/L' }] },
  { code: 'UE', name: 'Kidney function', kind: 'BLOOD', items: [{ label: 'Creatinine', unit: 'µmol/L' }, { label: 'Sodium', unit: 'mmol/L' }, { label: 'Potassium', unit: 'mmol/L' }] },
  { code: 'CXR', name: 'Chest X-ray', kind: 'IMAGING', items: [{ label: 'Lungs', unit: null }, { label: 'Heart size', unit: null }] },
]

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
const demoOrder = (id: string, ref: string, who: string, code: string, priority: LabOrder['priority'], status: LabOrder['status'], minutes: number, note: string | null): LabOrder => {
  const p = patient(who)!
  const t = TESTS.find((x) => x.code === code)!
  return {
    id, reference: ref, testCode: code, testName: t.name, kind: t.kind, priority, status, note, orderedBy: 'Dr Okafor', orderedAt: ago(minutes), resultId: null,
    patient: { id: p.id, name: p.name, hospitalNumber: p.no, age: p.age, gender: p.sex === 'F' ? 'FEMALE' : 'MALE', allergies: [] },
  }
}

const ORDERS: LabOrder[] = [
  demoOrder('o1', 'LAB-00031', 'emeka', 'UE', 'URGENT', 'COLLECTED', 25, 'On a water tablet since Monday.'),
  demoOrder('o2', 'LAB-00029', 'bola', 'CXR', 'ROUTINE', 'ORDERED', 80, null),
  demoOrder('o3', 'LAB-00030', 'rukayat', 'FBC', 'ROUTINE', 'COLLECTED', 55, null),
]

const BenchDemo = () => {
  const [orders, setOrders] = useState(ORDERS)
  return (
    <BenchView orders={orders} tests={TESTS} collecting={false} sending={false} error={null} reset={() => {}}
      onCollect={(id) => setOrders((os) => os.map((o) => (o.id === id ? { ...o, status: 'COLLECTED' } : o)))}
      onSend={(id, _report, done) => { setOrders((os) => os.filter((o) => o.id !== id)); done() }} />
  )
}

const BenchPage = () => (isLive ? <BenchLive /> : <BenchDemo />)

export default BenchPage
