import { Note, PageHead } from '@/components/ui'
import { isLive } from '@/lib/config'
import ObsLive from './obs-live'

// The score comes from the API, so the demo has no made-up obs to show.
const ObsDemo = () => (
  <>
    <PageHead kicker="Ward" title="Ward obs" />
    <Note>Ward obs and their NEWS2 score come from the API. Run the staff app with the API to use this screen.</Note>
  </>
)

const ObsPage = () => (isLive ? <ObsLive /> : <ObsDemo />)

export default ObsPage
