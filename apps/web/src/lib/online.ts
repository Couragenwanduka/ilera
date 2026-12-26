import { useSyncExternalStore } from 'react'
import { useDemo } from '@/lib/demo/store'

const subscribe = (l: () => void) => {
  window.addEventListener('online', l)
  window.addEventListener('offline', l)
  return () => { window.removeEventListener('online', l); window.removeEventListener('offline', l) }
}

/** False when the phone has no internet, or the demo is pretending it has none. */
export const useOnline = () => {
  const real = useSyncExternalStore(subscribe, () => navigator.onLine)
  const { offline } = useDemo()
  return real && !offline
}
