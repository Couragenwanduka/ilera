import { useId } from 'react'

// Drawn portraits of the demo hospital's people. Flat shapes, so they match the screens around them.
export type Look = {
  skin: string
  hair: 'short' | 'wrap' | 'locs' | 'cap' | 'puff'
  hairColour?: string
  wrapColour?: string
  top: string
  tint: string
  extra?: 'stethoscope' | 'coat' | 'vest' | 'badge'
}

const Hair = ({ l }: { l: Look }) => {
  const h = l.hairColour ?? '#1B1410'
  switch (l.hair) {
    case 'short':
      return <path d="M38 50 C36 26 84 26 82 50 C80 40 72 33 60 33 C48 33 40 40 38 50 Z" fill={h} />
    case 'puff':
      return <g fill={h}><circle cx="60" cy="20" r="13" /><path d="M38 50 C36 28 84 28 82 50 C80 40 72 34 60 34 C48 34 40 40 38 50 Z" /></g>
    case 'locs':
      return (
        <g fill={h}>
          <path d="M37 52 C34 24 86 24 83 52 C80 40 72 32 60 32 C48 32 40 40 37 52 Z" />
          {[36, 41, 79, 84].map((x) => <rect key={x} x={x - 2.5} y="40" width="5" height="34" rx="2.5" />)}
        </g>
      )
    case 'cap':
      return <g><path d="M38 46 C38 32 82 32 82 46 Z" fill={l.wrapColour ?? '#FFFFFF'} /><path d="M40 44 H80" stroke="#C9CEE3" strokeWidth="2" /></g>
    case 'wrap':
      return (
        <g fill={l.wrapColour ?? '#E0782F'}>
          <path d="M34 46 C30 14 90 14 86 46 C80 36 72 32 60 32 C48 32 40 36 34 46 Z" />
          <path d="M70 18 C82 8 96 14 90 26 C84 22 78 22 72 26 Z" opacity="0.85" />
          <path d="M40 38 C52 30 68 30 80 38" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
        </g>
      )
  }
}

const Person = ({ look, size = 88, label }: { look: Look; size?: number; label?: string }) => {
  const clip = useId()
  return (
  <svg width={size} height={size} viewBox="0 0 120 120" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="flex-none">
    <defs><clipPath id={clip}><circle cx="60" cy="60" r="60" /></clipPath></defs>
    <g clipPath={`url(#${clip})`}>
      <rect width="120" height="120" fill={look.tint} />
      <g transform="translate(-12 -2) scale(1.2)">
      <path d="M18 124 C18 94 38 84 60 84 C82 84 102 94 102 124 Z" fill={look.top} />
      {look.extra === 'coat' && <path d="M46 86 L60 108 L74 86 L82 89 L64 124 H56 L38 89 Z" fill="#FFFFFF" />}
      {look.extra === 'vest' && <path d="M22 106 H98 V112 H22 Z" fill="#E0E36A" />}
      <rect x="52" y="70" width="16" height="18" rx="6" fill={look.skin} />
      <circle cx="39" cy="54" r="5" fill={look.skin} /><circle cx="81" cy="54" r="5" fill={look.skin} />
      <ellipse cx="60" cy="52" rx="21" ry="24" fill={look.skin} />
      <Hair l={look} />
      <circle cx="52" cy="54" r="2.4" fill="#1B1410" /><circle cx="68" cy="54" r="2.4" fill="#1B1410" />
      <path d="M52 64 Q60 70 68 64" fill="none" stroke="#1B1410" strokeWidth="2.4" strokeLinecap="round" />
      {look.extra === 'stethoscope' && <g fill="none" stroke="#3A3D57" strokeWidth="3" strokeLinecap="round"><path d="M46 86 C44 100 52 108 60 108 C68 108 76 100 74 86" /><circle cx="60" cy="110" r="4" fill="#C9CEE3" /></g>}
      {look.extra === 'badge' && <rect x="70" y="96" width="14" height="9" rx="2" fill="#FFFFFF" />}
      </g>
    </g>
  </svg>
  )
}

export default Person
