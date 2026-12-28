import { ErrorCard, Loading } from '@ilera/ui'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import Screen from '@/components/screen'
import { lagosDayTime } from '@/lib/time'
import { NotUrgent } from './messages'
import { useSend, useSendFile, useThread } from '../hooks/use-messages'
import Attachment from './attachment'

const ThreadPage = () => {
  const { id } = useParams()
  const thread = useThread(id)
  const send = useSend()
  const sendFile = useSendFile()
  const fileInput = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const count = thread.data?.items.length ?? 0
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [count])
  const who = thread.data?.conversation.with

  return (
    <Screen title={who?.name ?? 'Messages'} back="/messages"
      footer={thread.data && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); if (t) send.mutate({ id: id!, text: t }, { onSuccess: () => setDraft('') }) }}>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" aria-label="Photo or PDF to send"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) sendFile.mutate({ id: id!, file: f, text: draft.trim() }, { onSuccess: () => setDraft('') })
            }} />
          <button type="button" aria-label="Send a photo or PDF" title="Send a photo or PDF (up to 5 MB)" disabled={sendFile.isPending} onClick={() => fileInput.current?.click()}
            className="h-12 w-12 rounded-2xl border-[1.5px] border-line bg-white text-xl font-semibold text-ink disabled:opacity-50">{sendFile.isPending ? '…' : '+'}</button>
          <label className="sr-only" htmlFor="msg">Message</label>
          <textarea id="msg" rows={1} value={draft} maxLength={4000} onChange={(e) => setDraft(e.target.value)} placeholder={`Message ${who?.name ?? ''}`}
            className="min-h-12 flex-1 resize-none rounded-2xl border-[1.5px] border-line bg-white px-4 py-3 text-base outline-none focus:border-indigo" />
          <button className="h-12 rounded-2xl bg-indigo px-5 font-semibold text-white disabled:bg-mist disabled:text-muted" disabled={!draft.trim() || send.isPending}>Send</button>
        </form>
      )}>
      <NotUrgent />
      {thread.isPending && <Loading label="Loading the conversation" />}
      {thread.isError && <ErrorCard title="We could not load this conversation." body={thread.error.message} />}
      {send.isError && <ErrorCard title="Your message did not send." body={send.error.message} safe="What you wrote is still in the box." />}
      {sendFile.isError && <ErrorCard title="The file did not send." body={sendFile.error.message} safe="Nothing was sent. What you wrote is still in the box." />}
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {thread.data?.items.filter((x) => x.type === 'MESSAGE').map((x) => (
          <li key={x.id} className={`flex max-w-[85%] flex-col gap-1 ${x.mine ? 'items-end self-end' : ''}`}>
            {x.attachment && <Attachment a={x.attachment} />}
            {(!x.attachment || x.text !== x.attachment.name) && <p className={`m-0 rounded-2xl px-4 py-3 text-[15px] whitespace-pre-wrap ${x.mine ? 'bg-indigo text-white' : 'bg-white text-ink'}`}>{x.text}</p>}
            <span className="font-mono text-[11px] text-muted">{lagosDayTime(x.at)}</span>
          </li>
        ))}
        {thread.data?.items.length === 0 && <li className="text-sm text-muted">No messages yet. Ask your question in plain words.</li>}
      </ol>
      <div ref={end} />
    </Screen>
  )
}

export default ThreadPage
