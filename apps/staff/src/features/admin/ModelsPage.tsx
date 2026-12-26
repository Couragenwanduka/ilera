import { Note, PageHead } from '../../components/ui'
import { isLive } from '../../lib/config'
import ModelsLive from './live/ModelsLive'

// The models page reads the real prediction log, so the demo has nothing honest to show.
const ModelsDemo = () => (
  <>
    <PageHead kicker="Every guess the system makes, checked against what happened" title="Models" />
    <Note>This page shows the real prediction log. Run the staff app against the hospital system (live mode) to see it.</Note>
  </>
)

const ModelsPage = () => (isLive ? <ModelsLive /> : <ModelsDemo />)

export default ModelsPage
