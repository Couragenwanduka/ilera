import { ErrorCard, Loading } from '@ilera/ui'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import Icon from '@/components/icons'
import { btn, inputCls } from '@/components/styles'
import { Avatar, Note, PageHead, Panel, Title } from '@/components/ui'
import { AVATAR_OF, CALL_LINE, callLength } from '../lib/people'
import { useContacts, useConversationWith, useConversations, useSendFile, useSendMessage, useThread } from '../hooks/use-messages'
import Attachment from './attachment'
import type { ConversationSummary } from '../types'
import { initials, lagosDay, lagosTime } from '@/lib/format'
import { useStartCall } from '@/modules/calls'

const when = (iso: string) => {
  const today = lagosDay(new Date().toISOString())
  return lagosDay(iso) === today ? lagosTime(iso) : lagosDay(iso)
}

const Conversation = ({ c, base }: { c: ConversationSummary; base: string }) => {
  const navigate = useNavigate()
  const thread = useThread(c.id)
  const send = useSendMessage()
  const sendFile = useSendFile()
  const fileInput = useRef<HTMLInputElement>(null)
  const start = useStartCall()
  const [draft, setDraft] = useState('')
  const end = useRef<HTMLLIElement>(null)
  const items = thread.data?.items ?? []
  const count = items.length
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [count])
  const call = (video: boolean) => start.mutate({ conversationId: c.id, video }, { onSuccess: (x) => navigate(`${base}/call/${x.id}`) })
  const staffThread = c.kind === 'STAFF'
  const who = c.with

  return (
    <Panel label={`Conversation with ${who?.name ?? 'someone'}`} className="min-h-[520px]">
      <div className="flex items-center gap-3 border-b border-rule pb-3">
        <Avatar ini={initials(who?.name ?? '?')} kind={AVATAR_OF[who?.role ?? 'DOCTOR']} size={40} />
        <span className="flex flex-1 flex-col"><span className="font-semibold">{who?.name}</span><span className="sub text-[13px]">{who?.sub}</span></span>
        {staffThread && (c.openCallId ? (
          <button type="button" className={btn.primary + ' h-10! text-sm'} onClick={() => navigate(`${base}/call/${c.openCallId}`)}>Join the call</button>
        ) : <>
          <button type="button" className={btn.small} aria-label={`Voice call ${who?.name}`} title="Voice call" disabled={start.isPending} onClick={() => call(false)}><Icon name="phone" size={16} /></button>
          <button type="button" className={btn.small} aria-label={`Video call ${who?.name}`} title="Video call" disabled={start.isPending} onClick={() => call(true)}><Icon name="cam" size={16} /></button>
        </>)}
      </div>
      {start.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{start.error.message}</p>}
      {!staffThread && <Note>Messages with patients are part of their record. For anything urgent, ask them to come in or call.</Note>}
      {thread.isPending && <Loading label="Loading the conversation" />}
      {thread.isError && <ErrorCard title="We could not load this conversation." body={thread.error.message} />}
      <ol className="flex max-h-[56vh] flex-1 flex-col gap-3 overflow-y-auto">
        {items.length === 0 && thread.isSuccess && <li className="sub text-sm">No messages yet.</li>}
        {items.map((x) => x.type === 'CALL' ? (
          <li key={`call-${x.callId}`} className="flex items-center gap-2 self-center rounded-full bg-desk px-3 py-1 text-[13px]">
            <Icon name={x.video ? 'cam' : 'phone'} size={14} />
            <span>{CALL_LINE[x.callStatus ?? 'ENDED'](x.mine, !!x.video)}{x.callStatus === 'ENDED' && x.seconds != null ? ` · ${callLength(x.seconds)}` : ''}</span>
            <span className="sub font-mono text-[11px]">{when(x.at)}</span>
          </li>
        ) : (
          <li key={x.id} className={`flex max-w-[85%] flex-col gap-1 ${x.mine ? 'items-end self-end' : ''}`}>
            {x.attachment && <Attachment a={x.attachment} />}
            {(!x.attachment || x.text !== x.attachment.name) && <p className={`rounded-2xl px-3.5 py-2.5 text-[15px] whitespace-pre-wrap ${x.mine ? 'bg-accent text-white' : 'bg-desk text-ink'}`}>{x.text}</p>}
            <span className="sub font-mono text-[11px]">{when(x.at)}</span>
          </li>
        ))}
        <li ref={end} aria-hidden="true" />
      </ol>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); if (t) send.mutate({ id: c.id, text: t }, { onSuccess: () => setDraft('') }) }}>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" aria-label="Photo or PDF to send"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) sendFile.mutate({ id: c.id, file: f, text: draft.trim() }, { onSuccess: () => setDraft('') })
          }} />
        <button type="button" className={btn.small + ' h-12!'} aria-label="Send a photo or PDF" title="Send a photo or PDF (up to 5 MB)" disabled={sendFile.isPending} onClick={() => fileInput.current?.click()}>{sendFile.isPending ? '…' : '+'}</button>
        <input aria-label="Message" className={inputCls} value={draft} maxLength={4000} onChange={(e) => setDraft(e.target.value)} placeholder={`Message ${who?.name ?? ''}`} />
        <button className={btn.primary} disabled={!draft.trim() || send.isPending}>Send</button>
      </form>
      {sendFile.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{sendFile.error.message}</p>}
      {send.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{send.error.message} Your message is still in the box.</p>}
    </Panel>
  )
}

const NewConversation = ({ onOpen }: { onOpen: (c: ConversationSummary) => void }) => {
  const contacts = useContacts()
  const open = useConversationWith()
  const [q, setQ] = useState('')
  const list = (contacts.data ?? []).filter((c) => `${c.name} ${c.sub}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Panel label="Start a conversation">
      <Title>Start a conversation</Title>
      <input aria-label="Find someone" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a doctor, nurse, pharmacist or your patient" />
      {contacts.isPending && <Loading label="Loading people" />}
      <ul className="flex max-h-80 flex-col overflow-y-auto">
        {list.slice(0, 40).map((c) => (
          <li key={c.id}>
            <button type="button" disabled={open.isPending} onClick={() => open.mutate(c.id, { onSuccess: onOpen })} className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-desk">
              <Avatar ini={initials(c.name)} kind={AVATAR_OF[c.role]} size={32} />
              <span className="flex min-w-0 flex-col"><span className="truncate text-sm font-semibold">{c.name}</span><span className="sub truncate text-xs">{c.sub}</span></span>
            </button>
          </li>
        ))}
        {contacts.isSuccess && list.length === 0 && <li className="sub p-2 text-sm">Nobody matches.</li>}
      </ul>
      {open.isError && <p role="alert" className="text-sm text-[#6B300A]"><span className="font-bold">! </span>{open.error.message}</p>}
    </Panel>
  )
}

// Messages with real data, for doctors, nurses and pharmacists. Checks for new ones every few seconds.
const MessagesLive = ({ base, kicker }: { base: string; kicker: string }) => {
  const list = useConversations()
  const [picked, setPicked] = useState<string | null>(null)
  const [tab, setTab] = useState<'STAFF' | 'PATIENT'>('STAFF')
  if (list.isPending) return <Loading label="Loading your messages" />
  if (list.isError) return <ErrorCard title="We could not load your messages." body={list.error.message} />
  const all = list.data.filter((c) => c.with)
  const hasPatients = all.some((c) => c.kind === 'PATIENT')
  const shown = hasPatients ? all.filter((c) => c.kind === tab) : all
  const current = all.find((c) => c.id === picked) ?? (picked ? null : shown[0] ?? null)

  return (
    <>
      <PageHead kicker={kicker} title="Messages" />
      <div className="grid gap-5 lg:grid-cols-[300px_1fr] 2xl:grid-cols-[300px_1fr_300px]">
        <Panel label="Conversations" className="p-3!">
          {hasPatients && (
            <div role="tablist" aria-label="Conversations" className="grid grid-cols-2 gap-1 rounded-xl bg-desk p-1">
              {(['STAFF', 'PATIENT'] as const).map((k) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => { setTab(k); setPicked(null) }} className={`h-9 rounded-lg text-sm font-semibold ${tab === k ? 'bg-white text-ink shadow-sm' : 'sub'}`}>{k === 'STAFF' ? 'Team' : 'Patients'}</button>)}
            </div>
          )}
          {shown.length === 0 && <p className="sub p-2 text-sm">No conversations yet. Start one with someone on the right.</p>}
          <ul className="flex flex-col">
            {shown.map((c) => (
              <li key={c.id}>
                <button type="button" aria-current={c.id === current?.id} onClick={() => setPicked(c.id)} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left ${c.id === current?.id ? 'bg-[#EEF0FB]' : ''}`}>
                  <Avatar ini={initials(c.with!.name)} kind={AVATAR_OF[c.with!.role]} size={36} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex justify-between gap-2 text-sm"><span className="truncate font-semibold text-ink">{c.with!.name}</span>{c.last && <span className="sub font-mono text-xs">{when(c.last.at)}</span>}</span>
                    <span className="sub truncate text-[13px]">{c.openCallId ? 'Call going on' : c.last ? `${c.last.mine ? 'You: ' : ''}${c.last.text}` : c.with!.sub}</span>
                  </span>
                  {c.unread > 0 && <span className="flex h-5 min-w-5 flex-none items-center justify-center rounded-full bg-kola px-1 text-[11px] font-bold text-white">{c.unread}<span className="sr-only"> new</span></span>}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        {current ? <Conversation key={current.id} c={current} base={base} /> : <Panel label="Conversation"><p className="sub text-sm">Pick a conversation, or start one.</p></Panel>}
        <div className="lg:col-start-1 lg:row-start-2 2xl:col-start-3 2xl:row-start-1">
          <NewConversation onOpen={(c) => { setPicked(c.id); setTab(c.kind) }} />
        </div>
      </div>
    </>
  )
}

export default MessagesLive
