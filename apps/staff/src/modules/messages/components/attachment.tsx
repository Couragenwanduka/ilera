import { useFileUrl } from '../hooks/use-messages'
import type { Attachment as File } from '../types'

const size = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`)

// A photo shows in the conversation; a PDF is a link that downloads it. Both are fetched with the sign-in.
const Attachment = ({ a }: { a: File }) => {
  const { url, error } = useFileUrl(a.id)
  if (error) return <p className="text-sm text-alarm">! We could not open {a.name}.</p>
  if (a.mime.startsWith('image/')) {
    return url
      ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={a.name} className="max-h-60 max-w-full rounded-xl border border-line object-contain" /></a>
      : <span className="sub text-sm">Loading {a.name}…</span>
  }
  return (
    <a href={url ?? undefined} download={a.name} aria-disabled={!url} className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink">
      <span aria-hidden="true">PDF</span><span className="flex-1">{a.name}</span><span className="sub font-normal">{size(a.size)}</span>
    </a>
  )
}

export default Attachment
