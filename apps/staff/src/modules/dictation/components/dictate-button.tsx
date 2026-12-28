import { useEffect, useRef, useState } from 'react'
import { btn } from '@/components/styles'
import { useTranscribe } from '../hooks/use-dictation'

const MAX_MS = 10 * 60_000

/**
 * Speak a note instead of typing it. Records your own microphone only, sends it to the
 * speech service on the hospital's server (English), and adds the text where you are
 * typing for you to check. The recording is not kept anywhere.
 */
const DictateButton = ({ onText, disabled = false }: { onText: (text: string) => void; disabled?: boolean }) => {
  const transcribe = useTranscribe()
  const [recording, setRecording] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const timer = useRef<number | null>(null)

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
    recorder.current?.stream.getTracks().forEach((t) => t.stop())
  }, [])

  const stop = () => {
    if (timer.current) window.clearTimeout(timer.current)
    recorder.current?.stop()
  }

  const start = async () => {
    setProblem(null)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setProblem('This browser cannot record. Type the note.')
      return
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setProblem('The microphone is blocked. Allow it for this site, or type the note.')
      return
    }
    const r = new MediaRecorder(stream)
    const parts: Blob[] = []
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      setRecording(false)
      const audio = new Blob(parts, { type: r.mimeType || 'audio/webm' })
      if (!audio.size) return
      transcribe.mutate(audio, {
        onSuccess: (d) => { if (d.text.trim()) onText(d.text.trim()); else setProblem('We heard nothing. Try again closer to the microphone.') },
      })
    }
    recorder.current = r
    r.start()
    setRecording(true)
    timer.current = window.setTimeout(stop, MAX_MS)
  }

  return (
    <span className="flex flex-col gap-1">
      <button type="button" className={`${btn.small} self-start`} disabled={disabled || transcribe.isPending} aria-pressed={recording}
        onClick={() => (recording ? stop() : void start())}>
        {recording ? '■ Stop and add the text' : transcribe.isPending ? 'Writing it out…' : '● Speak the note'}
      </button>
      {recording && <span role="status" className="text-xs font-semibold text-alarm">Recording your microphone. Up to 10 minutes.</span>}
      {(problem ?? transcribe.error?.message) && <span role="alert" className="text-xs text-alarm">! {problem ?? transcribe.error?.message}</span>}
    </span>
  )
}

export default DictateButton
