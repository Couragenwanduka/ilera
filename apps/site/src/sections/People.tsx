import Person from './Person'
import { PEOPLE } from './cast'

// What each person needs from their day. These are the demo hospital's characters, not quotes.
const NEEDS: Array<[keyof typeof PEOPLE, string]> = [
  ['funke', 'Starts at 07:00 with handover. Needs to see who is due without walking the whole ward.'],
  ['okafor', 'A full clinic every morning. Needs to know what changed before the patient sits down.'],
  ['sani', 'Checks every prescription. Needs the allergy flag before the medicine leaves the window.'],
  ['chidi', 'Works from the van on 3G. Needs the hospital ready before he reaches the door.'],
  ['toyin', 'Keeps beds, staff and vans moving. Needs one honest view of tonight.'],
  ['chiamaka', 'Reads Igbo. Needs her results in plain words, on her own phone.'],
]

const People = () => (
  <section aria-labelledby="people-h" className="bg-white">
    <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 lg:px-8 py-16">
      <div className="flex flex-col gap-2">
        <span className="font-mono text-xs tracking-widest text-indigo">THE PEOPLE ON SHIFT</span>
        <h2 id="people-h" className="m-0 font-display text-3xl font-bold md:text-4xl">Built around people, not screens.</h2>
        <p className="m-0 max-w-[62ch] text-muted">Meet the people of our demo hospital. Every screen in Ìlera starts with one of them and what their day asks of them.</p>
      </div>
      <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {NEEDS.map(([k, need]) => {
          const p = PEOPLE[k]
          return (
            <li key={k} className="flex gap-4 rounded-3xl bg-paper p-5">
              <Person look={p.look} size={72} />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="font-display text-lg font-bold">{p.name}</span>
                <span className="text-sm font-semibold" style={{ color: p.colour }}>{p.role}</span>
                <span className="text-[15px] text-muted">{need}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  </section>
)

export default People
