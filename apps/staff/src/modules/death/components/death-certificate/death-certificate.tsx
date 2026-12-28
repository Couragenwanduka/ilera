import { Note, PageHead } from '@/components/ui'
import { isLive } from '@/lib/config'
import DeathCertificateLive from './death-certificate-live'

// The certificate belongs to a signed death record, so the demo has nothing to show.
const DeathCertificateDemo = () => (
  <>
    <PageHead kicker="Deaths" title="Certificate of cause of death" />
    <Note>The certificate is written from a signed death record in the API. Run the staff app with the API to use this screen.</Note>
  </>
)

const DeathCertificatePage = () => (isLive ? <DeathCertificateLive /> : <DeathCertificateDemo />)

export default DeathCertificatePage
