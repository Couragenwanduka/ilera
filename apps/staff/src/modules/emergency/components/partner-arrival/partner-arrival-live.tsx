import { Loading, Logo } from '@ilera/ui'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { usePartnerLink, usePartnerNotice } from '../../hooks/use-er'
import type { NoticeWhat } from '../../types'

const WHAT: Array<[NoticeWhat, string]> = [['ROAD_CRASH', 'Road crash'], ['FALL', 'Fall'], ['FIRE', 'Fire'], ['ASSAULT', 'Assault'], ['OTHER', 'Other']]
const LEVELS: Array<[string, string]> = [['Red · life at risk', 'bg-[#B3261E] text-white'], ['Amber · hurt, talking', 'bg-[#FFF3E8] text-[#8A5200]'], ['Green · can walk', 'bg-[#E3F2E9] text-[#1E6B42]']]
const ETA = [10, 25, 45]
const chip = (on: boolean) => `h-10 rounded-xl px-3 text-[13px] font-semibold ${on ? 'bg-[#15172A] text-white' : 'bg-white text-ink'}`

// The page a partner (FRSC, police, fire) opens from their link, with no app or sign-in.
// It never asks who is paying: emergency care is never held for money.
const ArrivalLive = () => {
  const [params] = useSearchParams()
  const code = params.get('code') ?? ''
  const link = usePartnerLink(code)
  const send = usePartnerNotice()
  const [what, setWhat] = useState<NoticeWhat>('ROAD_CRASH')
  const [lv, setLv] = useState([1])
  const [eta, setEta] = useState(25)
  const [note, setNote] = useState('')
  const line = link.data?.erLine
  const tel = line ? `tel:${line.replace(/\s/g, '')}` : undefined
  const count = (n: number) => lv.filter((x) => x === n).length

  return (
    <div className="flex min-h-full justify-center bg-[#E9EBF3]">
      <main className="flex min-h-screen w-full max-w-[440px] flex-col gap-4 bg-[#F5F6FA] p-4 pb-8">
        <header className="flex items-center gap-2.5"><Logo /><span className="sub ml-auto text-right text-xs">Emergency</span></header>
        <section>
          <h1 className="font-display text-[28px] leading-tight font-bold">Bringing someone in</h1>
          {link.isPending && code && <Loading label="Checking your link" />}
          {link.data && <><p className="font-semibold">{link.data.partner}</p><p className="sub text-sm">Partner link checked · no app needed</p></>}
          {(!code || link.isError) && <p className="mt-2 rounded-xl bg-[#FFF3E8] p-3 text-sm text-[#8A5200]" role="alert">This link isn't one we know. Ask the hospital for a new partner link, or call the emergency team.</p>}
        </section>

        {link.data && !send.isSuccess && (<>
          <fieldset className="flex flex-col gap-2"><legend className="mb-2 text-sm font-semibold">What happened</legend>
            <div className="flex flex-wrap gap-2">{WHAT.map(([v, l]) => <button key={v} type="button" aria-pressed={what === v} className={chip(what === v)} onClick={() => setWhat(v)}>{l}</button>)}</div>
          </fieldset>
          <div className="flex items-center justify-between rounded-2xl bg-white p-3">
            <span id="count" className="text-sm font-semibold">How many people</span>
            <div className="flex items-center gap-3" role="group" aria-labelledby="count">
              <button type="button" aria-label="One fewer" disabled={lv.length <= 1} className="h-10 w-10 rounded-xl bg-[#F5F6FA] text-lg disabled:opacity-40" onClick={() => setLv(lv.slice(0, -1))}>−</button>
              <span className="w-6 text-center font-mono text-xl" aria-live="polite">{lv.length}</span>
              <button type="button" aria-label="One more" disabled={lv.length >= 20} className="h-10 w-10 rounded-xl bg-[#F5F6FA] text-lg disabled:opacity-40" onClick={() => setLv([...lv, 1])}>+</button>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold">How bad, for each person. Tap to change.</p>
            {lv.map((l, i) => <button key={i} type="button" className={`flex h-12 items-center justify-between rounded-xl px-4 text-sm ${LEVELS[l][1]}`} onClick={() => setLv(lv.map((x, j) => (j === i ? (x + 2) % 3 : x)))}><span>Person {i + 1}</span><span className="font-semibold">{LEVELS[l][0]}</span></button>)}
          </div>
          <fieldset><legend className="mb-2 text-sm font-semibold">How far away</legend>
            <div className="flex gap-2">{ETA.map((e) => <button key={e} type="button" aria-pressed={eta === e} className={`flex-1 ${chip(eta === e)}`} onClick={() => setEta(e)}>{e} min</button>)}</div>
          </fieldset>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Anything else (optional)
            <input className="h-12 rounded-xl border border-line bg-white px-3 text-base" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. one person trapped, freed now" />
          </label>
        </>)}

        {send.isSuccess && (
          <section className="flex flex-col gap-2 rounded-2xl bg-[#E3F2E9] p-4 text-[#1E6B42]" role="status">
            <p className="text-lg font-bold">✓ The emergency team has it</p>
            <p className="text-[15px] text-ink">They are getting ready for {lv.length} {lv.length === 1 ? 'person' : 'people'}, in about {eta} minutes. Bring them to the emergency door.</p>
            {line && <p className="text-[15px] text-ink">If things change, call <a href={tel} className="font-semibold underline">{line}</a>.</p>}
          </section>
        )}
        {send.isError && <p role="alert" className="rounded-xl bg-[#FFF3E8] p-3 text-sm text-[#8A5200]">! {send.error.message}</p>}

        {link.data && (send.isSuccess
          ? <button type="button" className="h-14 rounded-2xl border border-line bg-white text-base font-semibold text-ink" onClick={() => send.reset()}>Send an update</button>
          : <button type="button" disabled={send.isPending} className="h-14 rounded-2xl bg-[#15172A] text-base font-semibold text-white" onClick={() => send.mutate({ code, what, reds: count(0), ambers: count(1), greens: count(2), etaMinutes: eta, note: note.trim() || undefined })}>{send.isPending ? 'Sending…' : 'Send to the emergency team'}</button>)}
        {line && <a href={tel} className="text-center text-sm font-semibold text-[#15172A] underline">Or call {line}</a>}
      </main>
    </div>
  )
}

export default ArrivalLive
