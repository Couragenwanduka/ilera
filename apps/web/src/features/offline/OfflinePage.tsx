import { Logo } from '@ilera/ui'
import { Link } from 'react-router'
import EmptyState from '../../components/EmptyState'
import { EmptyArt, primaryCls } from '../../components/emptyArt'
import Screen from '../../components/Screen'
import { updateDemo } from '../../lib/demo/store'
import { HOSPITAL } from '../../lib/demo/world'

// Shown instead of a page when there is no internet. An emergency still works, by SMS or USSD.
const OfflinePage = () => (
  <Screen tabs>
    <header className="pt-3"><Logo tile="#1F2A82" dots="#FFFFFF" /></header>
    <EmptyState art={EmptyArt.offline} title="You're offline" body="Nothing is lost. What you did is saved and will send when you're back online.">
      {/* In the demo this also stops pretending. With a real network drop it only checks again. */}
      <button type="button" className={primaryCls} onClick={() => updateDemo({ offline: false })}>Try again</button>
    </EmptyState>
    <Link to="/ambulance" className="flex items-center gap-3 rounded-3xl bg-alarm-soft p-4 text-alarm no-underline">
      <span className="flex flex-1 flex-col"><span className="font-semibold">Emergency? It still works.</span><span className="text-[13px]">By SMS, or dial <span className="font-mono">{HOSPITAL.ussd}</span> with no data.</span></span>
      <span aria-hidden="true" className="text-xl">›</span>
    </Link>
  </Screen>
)

export default OfflinePage
