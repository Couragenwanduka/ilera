import { Link } from 'react-router'
import Screen from '../components/Screen'

const NotFound = () => (
  <Screen>
    <div className="flex flex-1 flex-col items-start justify-center gap-3">
      <h1 className="m-0 font-display text-3xl font-bold">This page is not here.</h1>
      <Link to="/" className="font-semibold text-indigo">Go to your home</Link>
    </div>
  </Screen>
)

export default NotFound
