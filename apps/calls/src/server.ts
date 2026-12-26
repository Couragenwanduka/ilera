import { createServer } from 'node:http'
import type { types } from 'mediasoup'
import { WebSocketServer, type WebSocket } from 'ws'
import { config } from './config.ts'
import { closeWorkers, leave, room, roomCount, startWorkers, transport, type Peer, type Room } from './rooms.ts'
import { verify } from './token.ts'

// Call signalling. A browser opens a WebSocket at /calls, sends {join: <pass>} first,
// then asks for transports, sends its microphone and camera, and receives the others'.
// The API decides who may join a call; this service only checks the pass it signed.

type Req = { id: number; method: string; data?: Record<string, unknown> }

const http = createServer((req, res) => {
  if (req.url === '/calls/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, rooms: roomCount() }))
    return
  }
  res.writeHead(404).end()
})
const wss = new WebSocketServer({ server: http, path: '/calls', maxPayload: 64 * 1024 })

const describe = (t: types.WebRtcTransport) => ({ id: t.id, iceParameters: t.iceParameters, iceCandidates: t.iceCandidates, dtlsParameters: t.dtlsParameters })
const producersOf = (r: Room, except: string) =>
  [...r.peers.values()].filter((p) => p.id !== except).flatMap((p) =>
    [...p.producers.values()].map((pr) => ({ producerId: pr.id, peerId: p.id, name: p.name, kind: pr.kind, source: pr.appData.source, paused: pr.paused })))

wss.on('connection', (ws: WebSocket) => {
  let r: Room | null = null
  let peer: Peer | null = null
  const send = (msg: object) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg)) }
  // Nobody may sit on an open socket without joining.
  const joinTimer = setTimeout(() => ws.close(4001, 'join first'), 10_000)

  const handle = async (q: Req): Promise<unknown> => {
    const d = q.data ?? {}
    if (q.method === 'join') {
      if (peer) throw new Error('Already in the call.')
      const pass = verify(String(d.token ?? ''), config.secret)
      if (!pass) throw new Error('This call link has ended. Open the call again.')
      let joined = await room(pass.call)
      const old = joined.peers.get(pass.sub)
      // The same person on a second device or tab: the newer one wins.
      if (old) { old.close(); leave(joined, old) }
      // Taking out the last person closes the room, so fetch it again: a fresh one if it closed.
      if (joined.router.closed) joined = await room(pass.call)
      if (joined.peers.size >= config.maxPeers) throw new Error('This call is full.')
      clearTimeout(joinTimer)
      r = joined
      peer = { id: pass.sub, name: pass.name, video: pass.video, transports: new Map(), producers: new Map(), consumers: new Map(), send, close: () => ws.close(4002, 'joined elsewhere') }
      r.peers.set(peer.id, peer)
      for (const other of r.peers.values()) if (other !== peer) other.send({ event: 'peerJoined', peerId: peer.id, name: peer.name })
      return {
        me: peer.id, video: pass.video, rtpCapabilities: r.router.rtpCapabilities,
        peers: [...r.peers.values()].filter((p) => p !== peer).map((p) => ({ peerId: p.id, name: p.name })),
        producers: producersOf(r, peer.id),
      }
    }
    if (!r || !peer) throw new Error('Join the call first.')
    const me = peer
    const here = r
    switch (q.method) {
      case 'createTransport': {
        if (me.transports.size >= 2) throw new Error('Too many connections.')
        const t = await transport(here)
        me.transports.set(t.id, t)
        return describe(t)
      }
      case 'connectTransport': {
        const t = me.transports.get(String(d.transportId))
        if (!t) throw new Error('No such connection.')
        await t.connect({ dtlsParameters: d.dtlsParameters as types.DtlsParameters })
        return {}
      }
      case 'restartIce': {
        const t = me.transports.get(String(d.transportId))
        if (!t) throw new Error('No such connection.')
        return { iceParameters: await t.restartIce() }
      }
      case 'produce': {
        const t = me.transports.get(String(d.transportId))
        if (!t) throw new Error('No such connection.')
        const kind = d.kind as types.MediaKind
        const source = d.source === 'screen' ? 'screen' : kind === 'audio' ? 'mic' : 'camera'
        // A voice call carries no video, whatever the browser asks for.
        if (kind === 'video' && !me.video) throw new Error('This is a voice call.')
        if ([...me.producers.values()].some((p) => p.appData.source === source)) throw new Error('Already sending that.')
        const p = await t.produce({ kind, rtpParameters: d.rtpParameters as types.RtpParameters, appData: { source } })
        me.producers.set(p.id, p)
        p.on('transportclose', () => me.producers.delete(p.id))
        for (const other of here.peers.values()) if (other !== me) other.send({ event: 'newProducer', producerId: p.id, peerId: me.id, name: me.name, kind, source, paused: false })
        return { id: p.id }
      }
      case 'closeProducer':
      case 'pauseProducer':
      case 'resumeProducer': {
        const p = me.producers.get(String(d.producerId))
        if (!p) return {}
        if (q.method === 'closeProducer') { p.close(); me.producers.delete(p.id) }
        else if (q.method === 'pauseProducer') await p.pause()
        else await p.resume()
        const event = { closeProducer: 'producerClosed', pauseProducer: 'producerPaused', resumeProducer: 'producerResumed' }[q.method]
        for (const other of here.peers.values()) if (other !== me) other.send({ event, producerId: p.id, peerId: me.id })
        return {}
      }
      case 'consume': {
        const t = me.transports.get(String(d.transportId))
        const producerId = String(d.producerId)
        const caps = d.rtpCapabilities as types.RtpCapabilities
        if (!t) throw new Error('No such connection.')
        if (!here.router.canConsume({ producerId, rtpCapabilities: caps })) throw new Error('This device cannot play that.')
        const c = await t.consume({ producerId, rtpCapabilities: caps, paused: true })
        me.consumers.set(c.id, c)
        const gone = () => { me.consumers.delete(c.id); send({ event: 'consumerClosed', consumerId: c.id }) }
        c.on('producerclose', gone)
        c.on('transportclose', () => me.consumers.delete(c.id))
        return { id: c.id, producerId, kind: c.kind, rtpParameters: c.rtpParameters }
      }
      case 'resumeConsumer': {
        await me.consumers.get(String(d.consumerId))?.resume()
        return {}
      }
      case 'leave': {
        leave(here, me)
        r = null; peer = null
        return {}
      }
      default:
        throw new Error('Unknown request.')
    }
  }

  ws.on('message', async (raw) => {
    let q: Req
    try { q = JSON.parse(String(raw)) as Req } catch { return }
    if (typeof q?.id !== 'number' || typeof q.method !== 'string') return
    try {
      send({ id: q.id, ok: true, data: await handle(q) })
    } catch (e) {
      send({ id: q.id, ok: false, error: e instanceof Error ? e.message : 'The call had a problem.' })
    }
  })
  ws.on('close', () => {
    clearTimeout(joinTimer)
    if (r && peer) leave(r, peer)
  })
})

// Keep-alives: a phone that drops off the network is taken out of the call within ~30 s.
const alive = new WeakMap<WebSocket, boolean>()
wss.on('connection', (ws) => { alive.set(ws, true); ws.on('pong', () => alive.set(ws, true)) })
setInterval(() => {
  for (const ws of wss.clients) {
    if (!alive.get(ws)) { ws.terminate(); continue }
    alive.set(ws, false)
    ws.ping()
  }
}, 15_000).unref()

// Stop cleanly on Ctrl+C or `docker stop`: close the sockets and media workers, then exit.
const stop = () => {
  for (const ws of wss.clients) ws.close(1001, 'server stopping')
  http.close()
  closeWorkers()
  process.exit(0)
}
process.once('SIGTERM', stop)
process.once('SIGINT', stop)

await startWorkers()
http.listen(config.port, () => console.log(`Calls service on :${config.port}, sending media from ${config.announcedAddress}`))
