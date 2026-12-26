import os from 'node:os'

const need = (name: string): string => {
  const v = process.env[name]
  if (!v) throw new Error(`Set ${name}. It must match calls.secret in the API.`)
  return v
}

export const config = {
  port: Number(process.env.CALLS_PORT ?? 4443),
  /** Shared with the API, which signs the join passes. */
  secret: need('CALLS_SECRET'),
  /** The address browsers send media to. Localhost in development; the server's public IP in production. */
  announcedAddress: process.env.CALLS_ANNOUNCED_ADDRESS ?? '127.0.0.1',
  listenIp: process.env.CALLS_LISTEN_IP ?? '0.0.0.0',
  rtcMinPort: Number(process.env.CALLS_RTC_MIN_PORT ?? 40000),
  rtcMaxPort: Number(process.env.CALLS_RTC_MAX_PORT ?? 40100),
  workers: Math.max(1, Math.min(Number(process.env.CALLS_WORKERS ?? os.availableParallelism()), 4)),
  /** A call room holds at most this many people. */
  maxPeers: 4,
}
