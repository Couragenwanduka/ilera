import { useEffect, useRef } from 'react'

/** Shows a video track. muted is for our own preview, so we do not hear ourselves. */
export const Video = ({ track, className, mirror }: { track: MediaStreamTrack; className?: string; mirror?: boolean }) => {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.srcObject = new MediaStream([track])
  }, [track])
  return <video ref={ref} autoPlay playsInline muted className={className} style={mirror ? { transform: 'scaleX(-1)' } : undefined} />
}

/** Plays a remote voice. Invisible. */
export const Audio = ({ track }: { track: MediaStreamTrack }) => {
  const ref = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.srcObject = new MediaStream([track])
  }, [track])
  return <audio ref={ref} autoPlay />
}
