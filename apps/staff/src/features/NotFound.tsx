import { Link } from 'react-router'
import { Panel } from '../components/ui'
import { btn } from '../components/styles'

const NotFound = () => (
  <Panel label="Not found" className="max-w-lg">
    <h1 className="font-display text-2xl font-bold">This page is not here</h1>
    <p className="sub">The link may be old, or the patient was moved to another doctor.</p>
    <Link to="/" className={btn.primary}>Back to Today</Link>
  </Panel>
)

export default NotFound
