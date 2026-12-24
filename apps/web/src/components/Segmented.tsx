// Two to four choices in a pill, like "Bank transfer | Card".
type Props<T extends string> = { label: string; options: Array<[T, string]>; value: T; onChange: (v: T) => void }

const Segmented = <T extends string>({ label, options, value, onChange }: Props<T>) => (
  <div role="tablist" aria-label={label} className="grid gap-1 rounded-2xl bg-mist p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
    {options.map(([k, text]) => (
      <button key={k} type="button" role="tab" aria-selected={value === k} onClick={() => onChange(k)}
        className={`h-11 rounded-xl text-[15px] font-semibold ${value === k ? 'bg-white text-indigo shadow-sm' : 'bg-transparent text-muted'}`}>
        {text}
      </button>
    ))}
  </div>
)

export default Segmented
