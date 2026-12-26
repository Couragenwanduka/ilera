// Minutes since the pain started, on a 60-minute ring. Red after the hour.
const ClockRing = ({ mins, label, size = 96 }: { mins: number | null; label: string; size?: number }) => (
  <div className="relative flex-none" style={{ width: size, height: size }} role="img" aria-label={mins === null ? label : `${mins} ${label}`}>
    <svg viewBox="0 0 50 50" className="h-full w-full -rotate-90">
      <circle cx="25" cy="25" r="22" fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth="5" />
      {mins !== null && <circle cx="25" cy="25" r="22" fill="none" stroke={mins >= 60 ? '#FF5A4E' : '#E0782F'} strokeWidth="5" strokeDasharray={`${(Math.min(mins, 60) / 60) * 138.2} 138.2`} strokeLinecap="round" />}
    </svg>
    <span className="absolute inset-0 flex flex-col items-center justify-center text-center">
      <span className="font-display text-2xl font-bold">{mins ?? '—'}</span>
      <span className="max-w-[70%] text-[9px] leading-tight opacity-75">{label}</span>
    </span>
  </div>
)

export default ClockRing
