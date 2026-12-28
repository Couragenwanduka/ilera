import { request } from '@/lib/api'

export type Dictated = { text: string; seconds: number }

export const dictationApi = {
  /** The browser's recording goes as the body; its own type (audio/webm…) is the Content-Type. */
  transcribe: (audio: Blob) => request<Dictated>('/dictation', { method: 'POST', body: audio }),
}
