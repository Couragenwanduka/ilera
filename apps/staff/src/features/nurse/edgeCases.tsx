import type { ReactNode } from 'react'
import { AiTag, Note, Title } from '../../components/ui'
import { Box, FakeChoice, Major, Match, Tries } from './EdgeParts'

// The hard days in the control room. Each has what we know, and a short list of what to do.
export type Edge = { kicker: string; title: string; tag: 'RED' | 'CHECK'; body: (done: Record<number, boolean>) => ReactNode; steps: Array<[string, string, string]>; rule: string }

export const EDGES: Record<string, Edge> = {
  dropped: {
    kicker: 'Edge case · line 2 · 14:12', title: 'The call dropped mid-sentence', tag: 'RED',
    body: () => (<>
      <Box label="Last words, 14:12:40"><p className="text-lg font-semibold">"Abeg come quick, my husband don fall for bathroom, e no dey—"</p><p className="sub text-sm">"Please come quickly, my husband fell in the bathroom, he isn't—" · AI: possible fall or stroke</p></Box>
      <Box label="The system is already trying"><Tries /></Box>
      <div className="grid gap-3 sm:grid-cols-2">
        <Box label="Where she is"><p className="font-semibold">Phone network area, about 400 m</p><p className="sub text-[13px]">Near Ogui market. Waiting for her pin to make it exact.</p></Box>
        <Box label="Her number"><p className="font-semibold">0806 ••• 2290 · Mrs Eze</p><p className="sub text-[13px]">Known: her husband Okon Eze, 66, diabetes, our patient.</p></Box>
      </div>
    </>),
    steps: [['Send AMB-1 to the market area', 'The crew gets the 400 m circle and the last words.', '14:13:10'], ['Ask for her pin by SMS', 'The link works on any phone. "Reply 1 if you cannot talk."', '14:13:15'], ['Check his record', 'Insulin, so it may be low sugar. Tell the crew.', '14:13:40'], ['Ask the market chairman to look', 'Partners lists a local contact for every market.', '14:14:20']],
    rule: 'A dropped call never cancels the van. If we know roughly where, the van goes now.',
  },
  unknown: {
    kicker: 'Edge case · from the Ogui Rd crash', title: 'We do not know his name yet', tag: 'RED',
    body: () => (<>
      <Box label="UNK-2041-A · made by the crew at 14:40"><p className="text-lg font-semibold">Unknown man, about 30</p><p className="text-[15px]">Okada crash, Ogui Rd. Not awake. Red okada jacket, black jeans, a scar on his left hand, a rosary on his wrist.</p><p className="sub text-[13px]">Blood group checked: O+. Treated as a full patient from the first minute. A name is not needed.</p></Box>
      <Box label="His things, counted by two people"><p className="text-[15px]">Phone, locked · ₦4,500 cash · okada keys · rosary · one shoe</p><p className="sub text-[13px]">Bag sealed 14:52 · Grace Obi, Chidi Eze</p></Box>
      <Match />
    </>),
    steps: [['Open his emergency contact', 'Phones show it on the lock screen. Ask the police to call if there is none.', '14:55'], ['Tell the police, Central division', 'For identity only. They do not stop his care.', '14:58'], ['List him in the family search', 'Other hospitals and the FRSC can see "unknown man, red jacket".', '15:02'], ['Keep his things locked', 'Only family with ID can collect them, signed.', '15:05']],
    rule: 'Treat first. Nobody waits for a name, an ID, a police report or money.',
  },
  many: {
    kicker: 'Edge case · 9th Mile, Onitsha road · 17:05', title: 'Bus crash: 14 people hurt', tag: 'RED',
    body: () => (<>
      <div className="grid grid-cols-3 gap-3">
        {([['RED · now', 3, 'bg-alarm text-white'], ['YELLOW · soon', 5, 'bg-[#FFF1D6] text-[#5C3600]'], ['GREEN · can walk', 6, 'bg-safe text-[#1E4D33]']] as const).map(([l, n, c]) => <div key={l} className={`rounded-2xl p-4 ${c}`}><p className="font-mono text-xs">{l}</p><p className="font-display text-3xl font-bold">{n}</p></div>)}
      </div>
      <div className="flex flex-col gap-2">
        <Title right={<span className="sub text-xs">AI split by beds free now · nurse confirms</span>}>Who goes where</Title>
        <ul className="flex flex-col divide-y divide-rule rounded-2xl bg-desk px-4 text-sm">
          {[['Obioma Specialist Hospital', '2 red · 2 yellow', 'AMB-1, AMB-3'], ['Teaching hospital', '1 red (head injury) · 2 yellow', 'State ambulance'], ['General hospital', '1 yellow', 'FRSC RS-14'], ['Clinic on Zik Ave', '6 green', 'Hired bus']].map(([p, w, h]) => <li key={p} className="flex flex-wrap justify-between gap-2 py-2.5"><span className="font-semibold">{p}</span><span>{w}</span><span className="sub">{h}</span></li>)}
        </ul>
      </div>
      <Major />
    </>),
    steps: [['Send every free van', 'AMB-1, AMB-3 and the state ambulance. FRSC already there.', '17:08'], ['Name a lead at the scene', 'Chidi Eze tags each person red, yellow or green with a band.', '17:15'], ['Tell the three hospitals', 'One message with how many and how bad.', '17:16'], ['Hire a bus for the 6 greens', 'From Partners. They go to the clinic, not the ER.', '17:30']],
    rule: 'Most hurt go to the nearest hospital first. Split them so no one place is swamped.',
  },
  breakdown: {
    kicker: 'Edge case · what if AMB-2 broke down on the way · 14:40', title: 'AMB-2 broke down with Tunde inside', tag: 'RED',
    body: (done) => (<>
      <p className={`rounded-2xl p-4 font-semibold ${done[0] ? 'bg-safe text-[#1E4D33]' : 'bg-[#FBE4E2] text-[#7A1A14]'}`} role="status">{done[0] ? 'AMB-4 · 2 min away' : 'AMB-2 stopped 14:40 · 9 km from the heart lab'}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Box label="Patient"><p className="font-semibold">Tunde Adeyemi stays in AMB-2</p><p className="sub text-[13px]">Power and oxygen still on. Grace is with him. Vitals still coming: pulse 104.</p></Box>
        <Box label="Same job"><p className="font-semibold">J-2041 carries on</p><p className="sub text-[13px]">AMB-4 gets the whole record. Nothing is typed twice. Heart lab told: 12 min later.</p></Box>
      </div>
    </>),
    steps: [['Send the nearest van: AMB-4', 'Was going back to base. 6 min away.', '14:41'], ['Tell the heart lab and Bola', 'One message: "Van changed, still coming, about 12 min later."', '14:41'], ['Ask FRSC to guard the van', 'Hazard lights on the expressway. RS-14 is 4 min away.', '14:42'], ['Book a tow for AMB-2', 'From Partners. Admin sees it on the fleet screen.', '14:50']],
    rule: 'The patient is never moved by the roadside unless the crew says it is safe.',
  },
  full: {
    kicker: 'Edge case · night · 03:12 · man, 54, can not breathe', title: 'Every ICU near us is full', tag: 'RED',
    body: (done) => (<>
      <div className="flex flex-col gap-2">
        <Title right={<span className="sub text-xs">live from partners · 03:12</span>}>ICU beds within 40 km</Title>
        <ul className="flex flex-col divide-y divide-rule rounded-2xl bg-desk px-4 text-sm">
          {[['Obioma Specialist Hospital, us', '0 of 4 ICU', 'here'], ['Teaching hospital, Ituku-Ozalla', '0 of 12 ICU', '23 min'], ['Federal Medical Centre', '0 of 8 ICU', '31 min'], ['Mother of Christ Specialist', 'No ventilator free', '18 min'], ['Niger Foundation', 'ICU closed: no oxygen', '20 min']].map(([p, w, m]) => <li key={p} className="flex flex-wrap justify-between gap-2 py-2.5"><span className="font-semibold">{p}</span><span className="text-alarm">✗ {w}</span><span className="font-mono">{m}</span></li>)}
        </ul>
      </div>
      <Box label="The plan, so he is never turned away"><p className="text-[15px] font-semibold">Bring him to us. Keep him on a ventilator in Resus bay 2 until a bed opens anywhere.</p>
        <p className={`text-sm ${done[3] ? 'font-semibold text-[#1E6B43]' : 'sub'}`} role="status">{done[3] ? '04:05 · FMC freed a bed. Move him in the morning with a doctor.' : 'The bed watch is not on yet.'}</p></Box>
    </>),
    steps: [['Call the state emergency line', 'They find beds outside our 40 km.', '03:14'], ['Make Resus bay 2 ready', 'Portable ventilator from theatre. Anaesthetist told.', '03:15'], ['Tell the crew: come to us', 'They keep the patient safe on the way. No change for them.', '03:15'], ['Watch for a free bed', 'You get a message the second any partner frees one.', '03:16']],
    rule: 'Full is never a reason to say no. We take him, keep him safe, and keep looking.',
  },
  fake: {
    kicker: 'Edge case · line 1 · 21:03', title: 'This might be a prank call', tag: 'CHECK',
    body: () => (<>
      <div className="flex flex-col gap-2 rounded-2xl bg-[#F4F0FD] p-4">
        <p className="flex items-center gap-2 text-sm font-semibold">Why the AI is not sure <AiTag>AI · CHECK IT</AiTag></p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px]">
          <li>This number made 6 calls this week. 5 found nobody hurt.</li>
          <li>Laughing in the background, and the caller hung up when asked the street.</li>
          <li>The place given is a school compound, closed at night.</li>
          <li className="font-semibold">But: if someone is hurt, every one of these could still be true.</li>
        </ul>
      </div>
      <Note tone="kola">If in doubt, send. A wasted trip costs fuel. A wrong guess costs a life.</Note>
      <FakeChoice />
    </>),
    steps: [['Call back once', 'A real caller usually picks up. Listen for the place, not the voice.', '21:04'], ['Choose what to send', 'Your choice is saved with the reason.', '21:05'], ['Flag the number', 'Admin sees it. The number is never blocked.', '21:06']],
    rule: 'We never block a number. The next call from it could be real, and it still goes straight through.',
  },
}
