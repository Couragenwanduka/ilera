import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Check, Choice, Note, PageHead, Panel, Switch, Title } from '@/components/ui'
import { lagosDay, lagosTime } from '@/lib/format'
import { useAlertSettings, useSaveAlertSettings } from '../../hooks/use-er'
import type { AlertSettings, NewAlertSettings } from '../../types'

const LANGS = ['English', 'Hausa', 'Yorùbá', 'Igbo']
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const draftOf = (s: AlertSettings): NewAlertSettings => ({
  callAfter: s.callAfter, speakerAfter: s.speakerAfter, nextAfter: s.nextAfter, quietFrom: s.quietFrom.slice(0, 5), quietTo: s.quietTo.slice(0, 5),
  voice: s.voice, languages: s.languages, listedWith112: s.listedWith112, quietWards: s.wards.filter((w) => w.quietAtNight).map((w) => w.wardId),
})

const Form = ({ s }: { s: AlertSettings }) => {
  const save = useSaveAlertSettings()
  const [d, setD] = useState(() => draftOf(s))
  const dirty = JSON.stringify(d) !== JSON.stringify(draftOf(s))
  const steps: Array<[keyof NewAlertSettings & ('callAfter' | 'speakerAfter' | 'nextAfter'), string]> = [['callAfter', 'Phone call to them'], ['speakerAfter', 'Ward speaker calls their name'], ['nextAfter', 'The next doctor on duty is paged']]
  const nudge = (k: 'callAfter' | 'speakerAfter' | 'nextAfter', by: number) => setD({ ...d, [k]: Math.max(15, Math.min(600, d[k] + by)) })
  const toggleLang = (l: string) => setD({ ...d, languages: d.languages.includes(l) ? (d.languages.length > 1 ? d.languages.filter((x) => x !== l) : d.languages) : [...d.languages, l] })
  const order = d.callAfter < d.speakerAfter && d.speakerAfter < d.nextAfter

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <div className="flex flex-col gap-5">
        <Panel label="If the doctor does not answer">
          <Title>If the doctor does not answer</Title>
          <ol className="flex flex-col gap-2">
            <li className="flex items-center gap-3 rounded-2xl bg-desk p-3"><span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">1</span><span className="flex-1 text-[15px]">Alert on their phone, through silent</span><span className="w-12 text-center font-mono text-sm">now</span></li>
            {steps.map(([k, label], i) => (
              <li key={k} className="flex items-center gap-3 rounded-2xl bg-desk p-3">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">{i + 2}</span>
                <span className="flex-1 text-[15px]">{label}</span>
                <span className="flex items-center gap-1">
                  <button type="button" aria-label={`Sooner: ${label}`} className="h-8 w-8 rounded-lg border border-line bg-white" onClick={() => nudge(k, -15)}>−</button>
                  <span className="w-12 text-center font-mono text-sm">{fmt(d[k])}</span>
                  <button type="button" aria-label={`Later: ${label}`} className="h-8 w-8 rounded-lg border border-line bg-white" onClick={() => nudge(k, 15)}>+</button>
                </span>
              </li>
            ))}
          </ol>
          {!order && <Note tone="kola">Each step must come after the one before.</Note>}
        </Panel>
        <Panel label="Quiet at night">
          <Title>Quiet at night</Title>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">From<input type="time" className={inputCls} value={d.quietFrom} onChange={(e) => setD({ ...d, quietFrom: e.target.value })} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">To<input type="time" className={inputCls} value={d.quietTo} onChange={(e) => setD({ ...d, quietTo: e.target.value })} /></label>
          </div>
          <p className="sub text-sm">Speakers stay off at night on these wards. Phones and calls still work.</p>
          {s.wards.map((w) => <Check key={w.wardId} on={d.quietWards.includes(w.wardId)} onChange={(on) => setD({ ...d, quietWards: on ? [...d.quietWards, w.wardId] : d.quietWards.filter((x) => x !== w.wardId) })} label={w.name} />)}
        </Panel>
      </div>
      <div className="flex flex-col gap-5">
        <Panel label="What the speakers say">
          <Title>What the speakers say</Title>
          <Choice label="Voice" value={d.voice} onChange={(voice) => setD({ ...d, voice })} options={[{ value: 'GENERATED', label: 'Generated voice' }, { value: 'RECORDED', label: 'Our own recording' }]} />
          <p className="text-sm font-semibold">Languages, in order</p>
          <div className="flex flex-wrap gap-2">{LANGS.map((l) => <button key={l} type="button" aria-pressed={d.languages.includes(l)} onClick={() => toggleLang(l)} className={`h-10 rounded-full px-3.5 text-sm ${d.languages.includes(l) ? 'bg-accent font-semibold text-white' : 'border border-line bg-white'}`}>{l}</button>)}</div>
          <Note>Only the doctor's name and the place are ever said. Never the patient or what is wrong.</Note>
        </Panel>
        <Panel label="112">
          <Switch on={d.listedWith112} onChange={(listedWith112) => setD({ ...d, listedWith112 })} label="Listed with the 112 emergency line" hint="Shown to partners so they know they can route calls here." />
        </Panel>
        {save.isError && <Note tone="alarm">{save.error.message}</Note>}
        <button type="button" className={btn.primary} disabled={!dirty || !order || save.isPending} onClick={() => save.mutate(d)}>{save.isPending ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}</button>
        {s.updatedAt && <p className="sub text-[13px]">Last changed by {s.updatedBy ?? 'someone'}, {lagosDay(s.updatedAt)} {lagosTime(s.updatedAt)}.</p>}
      </div>
    </div>
  )
}

// How a page climbs when the doctor does not answer, and what ward speakers say. Admin only.
const AlertsLive = () => {
  const s = useAlertSettings()
  return (
    <>
      <PageHead kicker="How Ìlera gets a doctor's attention in an emergency" title="Alerts and speakers" />
      {s.isPending && <Loading label="Loading settings" />}
      {s.isError && <ErrorCard title="We could not load the settings." body={s.error.message} />}
      {s.data && <Form key={s.data.updatedAt ?? 'first'} s={s.data} />}
    </>
  )
}

export default AlertsLive
