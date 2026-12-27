import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { PageHead, Panel, Title } from '@/components/ui'
import { lagosTime, minutesUntil } from '@/lib/format'
import { useErBoard, useNoticeSeen } from '../../hooks/use-er'
import { COLOUR } from '../../lib/colour'
import type { CaseLine } from '../../types'
import CasePanel from '../case-panel/case-panel'

const clock = (c: CaseLine) => (c.colour === 'RED' ? `${c.minutesIn} min in` : `${c.minutesIn} of ${COLOUR[c.colour].target} min`)
const pct = (c: CaseLine) => (c.colour === 'RED' ? 100 : Math.min(100, Math.round((c.minutesIn / COLOUR[c.colour].target) * 100)))

// The emergency board: bays, who is waiting and who is on the way. Refreshes every 10 seconds.
const NurseEmergencyLive = () => {
  const board = useErBoard()
  const seen = useNoticeSeen()
  const [picked, setPicked] = useState<string | null>(null)
  if (board.isPending) return <Loading label="Loading the board" />
  if (board.isError) return <ErrorCard title="We could not load the emergency board." body={board.error.message} />
  const b = board.data
  const all = [...b.bays.flatMap((x) => (x.occupant ? [x.occupant] : [])), ...b.waiting]
  const caseId = picked && all.some((c) => c.id === picked) ? picked : all[0]?.id ?? null

  return (
    <>
      <PageHead kicker="Resus and the bays" title="Emergency" right={<Link to="/nurse/emergency/new" className={btn.primary}>New emergency</Link>} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" role="radiogroup" aria-label="Bays">
        {b.bays.map((x) => {
          const c = x.occupant
          return (
            <button key={x.code} type="button" role="radio" aria-checked={!!c && c.id === caseId} disabled={!c} onClick={() => c && setPicked(c.id)}
              className={`flex flex-col gap-2 rounded-2xl p-4 text-left ${c ? COLOUR[c.colour].card : 'border-[1.5px] border-dashed border-line bg-white text-ink'} ${c && c.id === caseId ? 'outline-3 outline-offset-2 outline-ink' : ''}`}>
              <span className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-medium">{x.label.toUpperCase()}</span><span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${c ? COLOUR[c.colour].tagCls : 'bg-mist text-muted'}`}>{c ? COLOUR[c.colour].tag : 'FREE'}</span></span>
              <span className="text-[15px] font-semibold">{c ? c.who : 'Free'}</span>
              {c && <span className="text-[13px] opacity-85">{c.complaint}</span>}
              {c && <span className="h-1.5 overflow-hidden rounded-full bg-black/10"><span className="block h-full bg-current opacity-60" style={{ width: `${pct(c)}%` }} /></span>}
              {c && <span className="text-xs font-semibold">{clock(c)}{c.seen ? ' · doctor with them' : ''}</span>}
            </button>
          )
        })}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col gap-5">
          <Panel label="On the way in">
            <Title>On the way in</Title>
            {b.incoming.length ? (
              <ul className="flex flex-col gap-2">
                {b.incoming.map((i) => (
                  <li key={`${i.kind}-${i.id}`} className="flex flex-col gap-1 rounded-xl bg-desk p-3">
                    <span className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-semibold">{i.from}</span>{i.expectedAt && <span className="font-mono text-sm text-kola">{minutesUntil(i.expectedAt) === 0 ? 'due now' : `about ${minutesUntil(i.expectedAt)} min`}</span>}</span>
                    <span className="text-sm">{i.what}{i.people ? ` · ${i.people} ${i.people === 1 ? 'person' : 'people'}` : ''}{i.reds ? ` · ${i.reds} red` : ''}{i.ambers ? ` · ${i.ambers} amber` : ''}{i.greens ? ` · ${i.greens} green` : ''}</span>
                    {i.kind === 'PARTNER' && !i.seen && <button type="button" className={`${btn.small} self-start`} disabled={seen.isPending} onClick={() => seen.mutate(i.id)}>Seen, getting ready</button>}
                    {i.seen && <span className="sub text-xs">Seen</span>}
                  </li>
                ))}
              </ul>
            ) : <p className="sub text-sm">Nobody is on the way.</p>}
          </Panel>
          <Panel label="Waiting">
            <Title>Waiting for a bay</Title>
            {b.waiting.length ? (
              <ul className="flex flex-col text-sm">
                {b.waiting.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => setPicked(c.id)} className={`flex w-full justify-between border-b border-rule py-2 text-left ${c.id === caseId ? 'font-semibold' : ''}`}>
                      <span><span className={`mr-2 rounded px-1.5 py-0.5 font-mono text-[10px] ${COLOUR[c.colour].tagCls}`}>{c.colour}</span>{c.who} · {c.complaint}</span>
                      <span className="font-mono">{c.minutesIn} min</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="sub text-sm">Nobody waiting.</p>}
            <p className="sub text-[13px]">Updated {lagosTime(new Date(board.dataUpdatedAt).toISOString())}</p>
          </Panel>
        </div>
        {caseId ? <CasePanel key={caseId} id={caseId} role="NURSE" bays={b.bays} /> : <Panel label="Nobody in"><p className="sub">Nobody is in emergency. Start a case when someone arrives.</p></Panel>}
      </div>
    </>
  )
}

export default NurseEmergencyLive
