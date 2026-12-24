// A drawn sketch of Enugu for the van screen, not a real map.
type Pin = { x: number; y: number; label: string; tone: 'van' | 'goal' | 'hosp' | 'red' | 'amber' | 'police' }
const ROADS: Array<[string, string, number, number]> = [
  ['M0 210 L360 190', 'Ogui Rd', 20, 200], ['M120 0 L150 320', 'Zik Ave', 156, 40], ['M20 60 C120 100 220 70 360 120', 'Abakpa Rd', 250, 84], ['M40 300 L360 20', 'Expressway to Ituku-Ozalla', 190, 150],
]
const FILL = { van: '#FFFFFF', goal: '#2EC4A6', hosp: '#7C5CFF', red: '#FF5A4E', amber: '#E0782F', police: '#5B8CFF' }

const CrewMap = ({ pins, route, label }: { pins: Pin[]; route?: string; label: string }) => (
  <svg viewBox="0 0 360 260" className="w-full rounded-2xl bg-[#111C2E]" role="img" aria-label={label}>
    <rect x="16" y="230" width="60" height="22" rx="6" fill="#16314A" /><text x="46" y="245" textAnchor="middle" fontSize="10" fill="#7F93AE">Park</text>
    {ROADS.map(([d, n, x, y]) => <g key={n}><path d={d} fill="none" stroke="#24324A" strokeWidth="8" strokeLinecap="round" /><text x={x} y={y} fontSize="9" fill="#7F93AE">{n}</text></g>)}
    {route && <path d={route} fill="none" stroke="#2EC4A6" strokeWidth="4" strokeDasharray="7 6" strokeLinecap="round" />}
    {pins.map((p) => (
      <g key={p.label}>
        {p.tone === 'van' || p.tone === 'police'
          ? <><rect x={p.x - 22} y={p.y - 10} width="44" height="20" rx="6" fill={FILL[p.tone]} /><text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="9" fontWeight="700" fill={p.tone === 'van' ? '#0E1624' : '#FFFFFF'}>{p.label}</text></>
          : <><circle cx={p.x} cy={p.y} r={p.tone === 'red' ? 14 : 8} fill={FILL[p.tone]} opacity={p.tone === 'red' ? 0.35 : 1} /><circle cx={p.x} cy={p.y} r="5" fill={FILL[p.tone]} /><text x={p.x > 260 ? p.x - 10 : p.x + 10} y={p.y - 9} textAnchor={p.x > 260 ? 'end' : 'start'} fontSize="10" fontWeight="600" fill="#FFFFFF">{p.label}</text></>}
      </g>
    ))}
  </svg>
)

export default CrewMap
