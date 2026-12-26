// A scrubber through the moments of one emergency, used to replay it in the demo.
const Moments = ({ items, at, onPick, dark = false }: { items: Array<[string, string]>; at: number; onPick: (i: number) => void; dark?: boolean }) => (
  <div role="radiogroup" aria-label="Moments" className={`flex flex-wrap gap-1.5 rounded-2xl p-1.5 ${dark ? 'bg-white/10' : 'bg-desk'}`}>
    {items.map(([t, label], i) => (
      <button key={t} type="button" role="radio" aria-checked={at === i} onClick={() => onPick(i)}
        className={`flex flex-col rounded-xl px-3 py-1.5 text-left ${at === i ? (dark ? 'bg-white text-[#0D3B37]' : 'bg-accent text-white') : dark ? 'text-white/80' : 'text-ink'}`}>
        <span className="font-mono text-xs">{t}</span><span className="text-sm font-semibold">{label}</span>
      </button>
    ))}
  </div>
)

export default Moments
