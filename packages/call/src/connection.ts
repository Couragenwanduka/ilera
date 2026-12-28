import { Device } from 'mediasoup-client'
import type { types } from 'mediasoup-client'

/** A pass from the API: a signed token and where the calls service listens (usually /calls). */
export type Pass = { token: string; url: string; iceServers?: RTCIceServer[] }

export type Remote = {
  peerId: string
  name: string
  audio: MediaStreamTrack | null
  video: MediaStreamTrack | null
  screen: MediaStreamTrack | null
  micOff: boolean
}

type Slot = 'audio' | 'video' | 'screen'
type Pending = { ok: (v: unknown) => void; fail: (e: Error) => void }
type ProducerInfo = { producerId: string; peerId: string; name: string; kind: 'audio' | 'video'; source: string; paused: boolean }

const wsUrl = (url: string) =>
  /^wss?:/.test(url) ? url : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${url}`

/**
 * One person in one call: the WebSocket to the calls service, the two WebRTC transports,
 * what we send (microphone, camera, screen) and what we receive from the others.
 */
export class Connection {
  private ws!: WebSocket
  private seq = 0
  private pending = new Map<number, Pending>()
  private device = new Device()
  private send?: types.Transport
  private recv?: types.Transport
  private producers: Partial<Record<Slot, types.Producer>> = {}
  private consumers = new Map<string, { peerId: string; slot: Slot; consumer: types.Consumer }>()
  private byProducer = new Map<string, string>()
  private closed = false
  readonly remotes = new Map<string, Remote>()
  videoAllowed = false

  private readonly onChange: () => void
  private readonly onDrop: (why: string) => void

  constructor(onChange: () => void, onDrop: (why: string) => void) {
    this.onChange = onChange
    this.onDrop = onDrop
  }

  private request<T>(method: string, data?: object): Promise<T> {
    const id = ++this.seq
    return new Promise<T>((ok, fail) => {
      this.pending.set(id, { ok: ok as (v: unknown) => void, fail })
      this.ws.send(JSON.stringify({ id, method, data }))
    })
  }

  private iceServers: RTCIceServer[] = []

  async join(pass: Pass) {
    this.iceServers = pass.iceServers ?? []
    // Closed while the pass was on its way (the screen went away): never connect.
    if (this.closed) return
    this.ws = new WebSocket(wsUrl(pass.url))
    await new Promise<void>((ok, fail) => {
      this.ws.onopen = () => ok()
      this.ws.onerror = () => fail(new Error('We could not reach the call. Check the network and try again.'))
    })
    if (this.closed) { this.ws.close(); return }
    this.ws.onmessage = (e) => this.message(JSON.parse(String(e.data)))
    this.ws.onclose = () => {
      for (const p of this.pending.values()) p.fail(new Error('The call connection closed.'))
      this.pending.clear()
      if (!this.closed) this.onDrop('The connection dropped.')
    }
    const joined = await this.request<{ video: boolean; rtpCapabilities: types.RtpCapabilities; peers: Array<{ peerId: string; name: string }>; producers: ProducerInfo[] }>('join', { token: pass.token })
    this.videoAllowed = joined.video
    await this.device.load({ routerRtpCapabilities: joined.rtpCapabilities })
    this.send = await this.transport('send')
    this.recv = await this.transport('recv')
    for (const p of joined.peers) this.peer(p.peerId, p.name)
    for (const p of joined.producers) await this.consume(p)
    this.onChange()
  }

  private async transport(direction: 'send' | 'recv') {
    const params = await this.request<types.TransportOptions>('createTransport')
    // A TURN relay, when the API gives one, lets phones on strict networks reach the call.
    const withRelay = this.iceServers.length ? { ...params, iceServers: this.iceServers } : params
    const t = direction === 'send' ? this.device.createSendTransport(withRelay) : this.device.createRecvTransport(withRelay)
    t.on('connect', ({ dtlsParameters }, ok, fail) => {
      this.request('connectTransport', { transportId: t.id, dtlsParameters }).then(() => ok(), fail)
    })
    if (direction === 'send') {
      t.on('produce', ({ kind, rtpParameters, appData }, ok, fail) => {
        this.request<{ id: string }>('produce', { transportId: t.id, kind, rtpParameters, source: appData.source }).then(ok, fail)
      })
    }
    t.on('connectionstatechange', async (state) => {
      if (this.closed) return
      if (state === 'disconnected') {
        // A short drop (a lift, a tunnel): try a new network path before giving up.
        try {
          const { iceParameters } = await this.request<{ iceParameters: types.IceParameters }>('restartIce', { transportId: t.id })
          await t.restartIce({ iceParameters })
        } catch { /* the failed state below reports it */ }
      }
      if (state === 'failed') this.onDrop('The connection dropped.')
    })
    return t
  }

  private peer(peerId: string, name: string) {
    if (!this.remotes.has(peerId)) this.remotes.set(peerId, { peerId, name, audio: null, video: null, screen: null, micOff: false })
    return this.remotes.get(peerId)!
  }

  private async consume(p: ProducerInfo) {
    if (!this.recv) return
    const c = await this.request<{ id: string; producerId: string; kind: 'audio' | 'video'; rtpParameters: types.RtpParameters }>('consume', {
      transportId: this.recv.id, producerId: p.producerId, rtpCapabilities: this.device.rtpCapabilities,
    })
    const consumer = await this.recv.consume({ id: c.id, producerId: c.producerId, kind: c.kind, rtpParameters: c.rtpParameters })
    const slot: Slot = p.kind === 'audio' ? 'audio' : p.source === 'screen' ? 'screen' : 'video'
    this.consumers.set(consumer.id, { peerId: p.peerId, slot, consumer })
    this.byProducer.set(p.producerId, consumer.id)
    const r = this.peer(p.peerId, p.name)
    r[slot] = consumer.track
    if (slot === 'audio') r.micOff = p.paused
    await this.request('resumeConsumer', { consumerId: consumer.id })
    this.onChange()
  }

  private drop(consumerId: string) {
    const c = this.consumers.get(consumerId)
    if (!c) return
    c.consumer.close()
    this.consumers.delete(consumerId)
    const r = this.remotes.get(c.peerId)
    if (r) r[c.slot] = null
    this.onChange()
  }

  private message(m: { id?: number; ok?: boolean; data?: unknown; error?: string; event?: string; [k: string]: unknown }) {
    if (m.id !== undefined) {
      const p = this.pending.get(m.id)
      this.pending.delete(m.id)
      if (m.ok) p?.ok(m.data)
      else p?.fail(new Error(m.error ?? 'The call had a problem.'))
      return
    }
    switch (m.event) {
      case 'peerJoined': this.peer(String(m.peerId), String(m.name)); this.onChange(); break
      case 'peerLeft': {
        for (const [id, c] of this.consumers) if (c.peerId === m.peerId) this.drop(id)
        this.remotes.delete(String(m.peerId))
        this.onChange()
        break
      }
      case 'newProducer': this.consume(m as unknown as ProducerInfo).catch(() => { /* that one stream is lost; the call goes on */ }); break
      case 'consumerClosed': this.drop(String(m.consumerId)); break
      case 'producerPaused':
      case 'producerResumed': {
        const c = this.consumers.get(this.byProducer.get(String(m.producerId)) ?? '')
        const r = c && this.remotes.get(c.peerId)
        if (r && c.slot === 'audio') { r.micOff = m.event === 'producerPaused'; this.onChange() }
        break
      }
    }
  }

  async sendTrack(slot: Slot, track: MediaStreamTrack) {
    if (!this.send) return
    const opts: types.ProducerOptions = { track, appData: { source: slot === 'audio' ? 'mic' : slot === 'screen' ? 'screen' : 'camera' } }
    // Weak signal is normal: keep video modest so voice keeps working.
    if (slot === 'video') opts.encodings = [{ maxBitrate: 500_000 }]
    if (slot === 'screen') opts.encodings = [{ maxBitrate: 1_000_000 }]
    if (slot !== 'audio') opts.codecOptions = { videoGoogleStartBitrate: 300 }
    this.producers[slot] = await this.send.produce(opts)
    track.addEventListener('ended', () => { void this.stopTrack(slot) })
  }

  async stopTrack(slot: Slot) {
    const p = this.producers[slot]
    if (!p) return
    delete this.producers[slot]
    p.track?.stop()
    p.close()
    await this.request('closeProducer', { producerId: p.id }).catch(() => {})
    this.onChange()
  }

  sending(slot: Slot) {
    return !!this.producers[slot]
  }

  async mute(on: boolean) {
    const p = this.producers.audio
    if (!p) return
    if (on) p.pause()
    else p.resume()
    await this.request(on ? 'pauseProducer' : 'resumeProducer', { producerId: p.id }).catch(() => {})
  }

  close() {
    if (this.closed) return
    this.closed = true
    for (const p of Object.values(this.producers)) { p?.track?.stop(); p?.close() }
    this.send?.close()
    this.recv?.close()
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ id: ++this.seq, method: 'leave' }))
      this.ws.close()
    } else if (this.ws?.readyState === WebSocket.CONNECTING) {
      this.ws.onopen = () => this.ws.close()
    }
  }
}
