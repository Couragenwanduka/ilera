import { Note, PageHead } from '@/components/ui'
import { isLive } from '@/lib/config'
import DeathNoticeLive from './death-notice-live'

// The notice is made only from a signed record, so the demo has nothing to print.
const DeathNoticeDemo = () => (
  <>
    <PageHead kicker="Deaths" title="Death notice" />
    <Note>The death notice is printed from a signed death record in the API. Run the staff app with the API to use this screen.</Note>
  </>
)

const DeathNoticePage = () => (isLive ? <DeathNoticeLive /> : <DeathNoticeDemo />)

export default DeathNoticePage
