import { useId } from 'react'

// Adire eleko tile: rings, a dot grid, a ladder and waves. Used only behind
// hero areas, never behind text people must read closely.
type Props = { color?: string; size?: number; opacity?: number }

const Adire = ({ color = '#2F3C99', size = 64, opacity = 0.35 }: Props) => {
  const id = useId().replace(/:/g, '')
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" style={{ opacity }}>
      <defs>
        <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" viewBox="0 0 64 64">
          <g fill="none" stroke={color} strokeWidth="1.4" strokeLinecap="round">
            <circle cx="16" cy="16" r="11" />
            <circle cx="16" cy="16" r="6.5" />
            <path d="M36 8h22M36 14h22M36 20h22M40 6v16M47 6v16M54 6v16" strokeWidth="1.1" />
            <path d="M4 46q6-8 12 0t12 0M4 56q6-8 12 0t12 0" />
          </g>
          <g fill={color}>
            <circle cx="16" cy="16" r="2" />
            {[40, 48, 56].flatMap((x) => [40, 48, 56].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

export default Adire
