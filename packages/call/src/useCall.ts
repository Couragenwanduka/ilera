import { useCallback, useEffect, useRef, useState } from 'react'
import { Connection, type Pass, type Remote } from './connection'

export type CallState = 'connecting' | 'live' | 'dropped'

const AUDIO: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
const VIDEO: MediaTrackConstraints = { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 } }

/**
 * Joins a call and keeps it going. getPass asks the API for a fresh pass each time we
 * connect. startWithCamera: false joins with the camera off, which uses less data.
 */
export const useCall = ({ getPass, startWithCamera }: { getPass: () => Promise<Pass>; startWithCamera: boolean }) => {
  const conn = useRef<Connection | null>(null)
  const [state, setState] = useState<CallState>('connecting')
  const [problem, setProblem] = useState<string | null>(null)
  const [remotes, setRemotes] = useState<Remote[]>([])
  const [local, setLocal] = useState<MediaStreamTrack | null>(null)
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [canVideo, setCanVideo] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const pass = useRef(getPass)
  pass.current = getPass

  useEffect(() => {
    let gone = false
    const c = new Connection(
      () => { if (!gone) { setRemotes([...c.remotes.values()].map((r) => ({ ...r }))); setSharing(c.sending('screen')); setCamOn(c.sending('video')) } },
      (why) => { if (!gone) { setState('dropped'); setProblem(why) } },
    )
    conn.current = c
    setState('connecting'); setProblem(null); setRemotes([]); setLocal(null)
    ;(async () => {
      try {
        const p = await pass.current()
        if (gone) return
        await c.join(p)
        if (gone) return
        setCanVideo(c.videoAllowed)
        try {
          const mic = await navigator.mediaDevices.getUserMedia({ audio: AUDIO })
          if (gone) { mic.getTracks().forEach((t) => t.stop()); return }
          await c.sendTrack('audio', mic.getAudioTracks()[0])
        } catch {
          setProblem('We could not use your microphone. Allow it in the browser to talk; you can still hear the call.')
        }
        if (c.videoAllowed && startWithCamera) {
          try {
            const cam = await navigator.mediaDevices.getUserMedia({ video: VIDEO })
            if (gone) { cam.getTracks().forEach((t) => t.stop()); return }
            const track = cam.getVideoTracks()[0]
            await c.sendTrack('video', track)
            setLocal(track); setCamOn(true)
          } catch {
            setProblem((p) => p ?? 'We could not use your camera. The call carries on with voice.')
          }
        }
        if (!gone) setState('live')
      } catch (e) {
        if (!gone) { setState('dropped'); setProblem(e instanceof Error ? e.message : 'We could not join the call.') }
      }
    })()
    return () => { gone = true; c.close() }
  }, [attempt, startWithCamera])

  const setMic = useCallback(async (on: boolean) => { await conn.current?.mute(!on); setMicOn(on) }, [])

  const setCam = useCallback(async (on: boolean) => {
    const c = conn.current
    if (!c) return
    if (!on) { await c.stopTrack('video'); setLocal(null); setCamOn(false); return }
    try {
      const track = (await navigator.mediaDevices.getUserMedia({ video: VIDEO })).getVideoTracks()[0]
      await c.sendTrack('video', track)
      setLocal(track); setCamOn(true)
    } catch {
      setProblem('We could not use your camera. The call carries on with voice.')
    }
  }, [])

  const setShare = useCallback(async (on: boolean) => {
    const c = conn.current
    if (!c) return
    if (!on) { await c.stopTrack('screen'); setSharing(false); return }
    try {
      const track = (await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })).getVideoTracks()[0]
      await c.sendTrack('screen', track)
      setSharing(true)
    } catch { /* they closed the picker */ }
  }, [])

  const leave = useCallback(() => { conn.current?.close() }, [])
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  return { state, problem, remotes, local, micOn, camOn, sharing, canVideo, setMic, setCam, setShare, leave, retry }
}
