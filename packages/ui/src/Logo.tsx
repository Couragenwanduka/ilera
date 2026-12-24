type Props = { size?: number; tile?: string; dots?: string; withName?: boolean; className?: string }

const Logo = ({ size = 30, tile = '#FFFFFF', dots = '#1A2370', withName = true, className = '' }: Props) => (
  <span className={`inline-flex items-center gap-2.5 ${className}`}>
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill={tile} />
      <circle cx="9" cy="9" r="2.4" fill={dots} />
      <circle cx="19" cy="9" r="2.4" fill={dots} />
      <circle cx="9" cy="19" r="2.4" fill={dots} />
      <circle cx="19" cy="19" r="2.4" fill="#E0782F" />
    </svg>
    {withName && <span className="font-display text-[22px] font-bold">Ìlera</span>}
  </span>
)

export default Logo
