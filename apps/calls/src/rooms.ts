import * as mediasoup from 'mediasoup'
import type { types } from 'mediasoup'
import { config } from './config.ts'

const codecs: types.RouterRtpCodecCapability[] = [
  { kind: 'audio', mimeType: 'audio/opus', clockRate: 48000, channels: 2 },
  { kind: 'video', mimeType: 'video/VP8', clockRate: 90000, parameters: { 'x-google-start-bitrate': 300 } },
  { kind: 'video', mimeType: 'video/H264', clockRate: 90000, parameters: { 'packetization-mode': 1, 'profile-level-id': '42e01f', 'level-asymmetry-allowed': 1 } },
]

export type Peer = {
  id: string
  name: string
  video: boolean
  transports: Map<string, types.WebRtcTransport>
  producers: Map<string, types.Producer>
  consumers: Map<string, types.Consumer>
  send: (msg: object) => void
  close: () => void
}

export type Room = { id: string; router: types.Router; peers: Map<string, Peer> }

const workers: types.Worker[] = []
let next = 0
const rooms = new Map<string, Room>()
const opening = new Map<string, Promise<Room>>()

export const startWorkers = async () => {
  for (let i = 0; i < config.workers; i++) {
    const w = await mediasoup.createWorker({ rtcMinPort: config.rtcMinPort, rtcMaxPort: config.rtcMaxPort, logLevel: 'warn' })
    // A dead worker means its calls dropped. Stop, so the process manager restarts us clean.
    w.on('died', () => { console.error('mediasoup worker died, exiting'); process.exit(1) })
    workers.push(w)
  }
}

/** The room for a call, made on first join. Two people joining at once share one room. */
export const room = (id: string): Promise<Room> => {
  const r = rooms.get(id)
  if (r && !r.router.closed) return Promise.resolve(r)
  let p = opening.get(id)
  if (!p) {
    p = (async () => {
      const router = await workers[next++ % workers.length].createRouter({ mediaCodecs: codecs })
      const made: Room = { id, router, peers: new Map() }
      rooms.set(id, made)
      opening.delete(id)
      return made
    })()
    opening.set(id, p)
  }
  return p
}

export const transport = (r: Room) =>
  r.router.createWebRtcTransport({
    listenInfos: [
      { protocol: 'udp', ip: config.listenIp, announcedAddress: config.announcedAddress },
      { protocol: 'tcp', ip: config.listenIp, announcedAddress: config.announcedAddress },
    ],
    enableUdp: true,
    enableTcp: true,
    preferUdp: true,
    // Weak networks: start low, let the browser climb.
    initialAvailableOutgoingBitrate: 300_000,
  })

/** Takes a peer out of a room and tells the others. The room closes when the last one leaves. */
export const leave = (r: Room, peer: Peer) => {
  if (r.peers.get(peer.id) !== peer) return
  r.peers.delete(peer.id)
  for (const t of peer.transports.values()) t.close()
  for (const other of r.peers.values()) other.send({ event: 'peerLeft', peerId: peer.id })
  if (r.peers.size === 0) {
    r.router.close()
    rooms.delete(r.id)
  }
}

export const roomCount = () => rooms.size

export const closeWorkers = () => { for (const w of workers) w.close() }
