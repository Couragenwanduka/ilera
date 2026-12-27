import { Note, PageHead } from '@/components/ui'
import { isLive } from '@/lib/config'
import HospitalsLive from './hospitals-live'

const HospitalsDemo = () => (
  <>
    <PageHead kicker="Where a van can take someone" title="Other hospitals" />
    <Note>This screen has no demo data. Start the app with the API to use it.</Note>
  </>
)

const HospitalsPage = () => (isLive ? <HospitalsLive /> : <HospitalsDemo />)

export default HospitalsPage
