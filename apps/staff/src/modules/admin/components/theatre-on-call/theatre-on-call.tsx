import { PageHead } from '@/components/ui'
import { isLive } from '@/lib/config'
import ClosuresPanel from './closures-panel'
import OnCallPanel from './on-call-panel'

// Theatre closures and the night on-call list. Live data only: the demo has no version of this screen.
const TheatreOnCallPage = () => (
  <>
    <PageHead kicker="Rotas" title="Theatres and on call" />
    {isLive ? (
      <div className="grid gap-5 xl:grid-cols-2">
        <ClosuresPanel />
        <OnCallPanel />
      </div>
    ) : <p className="panel sub p-4 text-sm">This screen works with the live API only.</p>}
  </>
)

export default TheatreOnCallPage
