import { createHmac, timingSafeEqual } from 'node:crypto'

/** What the API puts in a join pass. */
export type Pass = { call: string; sub: string; name: string; video: boolean; exp: number }

const b64 = (b: Buffer) => b.toString('base64url')

export const sign = (p: Pass, secret: string) => {
  const body = b64(Buffer.from(JSON.stringify(p)))
  return `${body}.${b64(createHmac('sha256', secret).update(body).digest())}`
}

/** The pass, or null when it is forged, garbled or out of date. */
export const verify = (token: string, secret: string, now = Date.now()): Pass | null => {
  const [body, mac, extra] = token.split('.')
  if (!body || !mac || extra !== undefined) return null
  const want = createHmac('sha256', secret).update(body).digest()
  const got = Buffer.from(mac, 'base64url')
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Pass
    if (typeof p.call !== 'string' || typeof p.sub !== 'string' || typeof p.exp !== 'number') return null
    return p.exp * 1000 > now ? p : null
  } catch {
    return null
  }
}
