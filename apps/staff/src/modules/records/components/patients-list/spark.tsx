// A tiny line of the last few readings. The dot is the latest one.
const Spark = ({ values, limit, label }: { values: number[]; limit: number; label: string }) => {
  const w = 72, h = 26
  const min = Math.min(...values, limit) - 4
  const max = Math.max(...values, limit) + 4
  const y = (v: number) => h - ((v - min) / (max - min)) * h
  const x = (i: number) => (values.length === 1 ? w / 2 : (i / (values.length - 1)) * w)
  const last = values[values.length - 1]
  return (
    <svg width={w} height={h} role="img" aria-label={label} className="overflow-visible">
      <line x1="0" x2={w} y1={y(limit)} y2={y(limit)} stroke="#C9CEE3" strokeDasharray="3 3" />
      <polyline fill="none" stroke="#1F2A82" strokeWidth="1.8" points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
      <circle cx={x(values.length - 1)} cy={y(last)} r="3" fill={last > limit ? '#E0782F' : '#1F2A82'} />
    </svg>
  )
}

export default Spark
