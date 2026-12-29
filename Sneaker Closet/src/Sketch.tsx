// Line work for the journal. It is worked out once from a fixed seed, so it is
// the same on every visit.
type Point = [number, number]
const round = (n: number) => Math.round(n * 10) / 10

// Northern lights: fine upright strokes hung along a slow curve.
const lights = (() => {
  let seed = 71
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const wobble = (size: number) => (random() - 0.5) * size
  const curtain = (from: number, to: number, base: (t: number) => number, tall: number) => {
    const length = Math.round((to - from) / 2.2)
    return Array.from({ length }, (_, i) => {
      const t = i / length
      const x = from + (to - from) * t + wobble(1.2)
      const y = base(t) + wobble(2.5)
      const height = tall * Math.sin(Math.PI * t) ** 0.6 * (0.8 + wobble(0.4))
      return `M${round(x)} ${round(y)}l${round(2 + wobble(1))} ${round(-height)}`
    }).join('')
  }
  return [
    curtain(60, 300, (t) => 62 - 22 * Math.sin(t * 5.2) + 6 * t, 40),
    curtain(170, 372, (t) => 42 + 14 * Math.sin(t * 5 + 1), 32),
  ]
})()
export function Aurora() {
  return (
    <svg className="aurora" viewBox="0 0 400 90" aria-hidden="true">
      {lights.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

// Height lines from a walking map, for the inside of the cover: two summits
// and the saddle between them, traced at even steps of height.
const lines = (() => {
  const step = 7.4
  const height = (x: number, y: number) =>
    1.05 * Math.exp(-(((x - 150) / 150) ** 2) - ((y - 170) / 135) ** 2) +
    0.92 * Math.exp(-(((x - 315) / 125) ** 2) - ((y - 440) / 150) ** 2) +
    0.05 * Math.sin(x / 31 + y / 58) +
    0.045 * Math.sin(y / 27 - x / 49)
  let d = ''
  for (let level = 0.06; level < 1.1; level += 0.075)
    for (let y = 0; y < 600; y += step)
      for (let x = 0; x < 444; x += step) {
        const corners: Point[] = [
          [x, y],
          [x + step, y],
          [x + step, y + step],
          [x, y + step],
        ]
        const crossings: Point[] = []
        corners.forEach(([ax, ay], i) => {
          const [bx, by] = corners[(i + 1) % 4]
          const a = height(ax, ay) - level
          const b = height(bx, by) - level
          if (a > 0 === b > 0) return
          const t = a / (a - b)
          crossings.push([ax + (bx - ax) * t, ay + (by - ay) * t])
        })
        for (let i = 0; i + 1 < crossings.length; i += 2)
          d += `M${crossings[i].map(round).join(' ')}L${crossings[i + 1].map(round).join(' ')}`
      }
  return d
})()
export function Contours() {
  return (
    <svg
      className="contours"
      viewBox="0 0 444 600"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path d={lines} />
    </svg>
  )
}

// The emblem on the cover, and in the middle of the round stamp.
export function Peaks() {
  return (
    <svg className="peaks" viewBox="0 0 64 40" aria-hidden="true">
      <path d="M3 37 24 6l8 12 6-8 23 27ZM17 16.500l5 4 3-4 3 4 3.500-4M33.500 16l4 3.500 3-3 4 2" />
    </svg>
  )
}

export function Stamp({ words, ink, turn }: { words: string; ink: string; turn: number }) {
  return (
    <svg
      className="stamp"
      viewBox="0 0 120 120"
      role="img"
      aria-label={words}
      style={{ color: ink, rotate: turn + 'deg' }}
    >
      <defs>
        <path id="stamp-arc" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0" />
      </defs>
      <circle cx="60" cy="60" r="56" />
      <circle cx="60" cy="60" r="35" strokeWidth="1" />
      <text>
        <textPath href="#stamp-arc" startOffset="25%" textAnchor="middle">
          {words}
        </textPath>
      </text>
      <path d="M36 74 54 46l7 11 5-7 19 24ZM40 96h40M47 101h26" />
    </svg>
  )
}
