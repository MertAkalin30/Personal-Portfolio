import {buildUpper} from './upper.mjs'
// Reference study, in profile.png pixels. +z points out of the photographed side.
import {
  photo,
  material,
  spline,
  patch,
  mix,
  smooth,
  blend,
  clamp,
  shade,
  write,
} from './surface.mjs'
const side = photo('profile'),
  top = photo('top'),
  bottom = photo('outsole')
const pi = Math.PI,
  { sin, cos, sqrt, abs } = Math
const upperEdge = spline([
  [16, 877],
  [40, 883],
  [100, 901],
  [180, 916],
  [260, 925],
  [340, 932],
  [465, 934],
  [565, 925],
  [705, 913],
  [840, 907],
  [1005, 902],
])
const rubber = spline([
  [16, 906],
  [60, 921],
  [140, 942],
  [230, 968],
  [290, 977],
  [410, 987],
  [510, 993],
  [660, 988],
  [790, 988],
  [925, 983],
  [1005, 979],
])
const floor = (x) => rubber(x) + 17 + 7 * smooth(785, 970, x) - 7*smooth(975,1005,x) + 12*smooth(105,26,x)-8*smooth(30,16,x)
const breadth = spline([
  [16, 125],
  [120, 154],
  [250, 177],
  [390, 178],
  [520, 162],
  [660, 141],
  [770, 137],
  [870, 136],
  [1005, 132],
])
const arc = (t) => sqrt(Math.max(0, 1 - clamp(1 - t) ** 2))
const width = (x, a, b) => breadth(x) * arc((x - a) / 162) * arc((b - x) / 145)
const center = (x) => -17 * sin((x - 84) / 139)
const sides = [1, -1]

const band = material(
  'Sail foxing',
  0.68,
  (u, v) => {
    const x = clamp(16 + 989 * u, 26, 994)
    const edge = upperEdge(x)
    const y = mix(edge + 3, rubber(x) - 2, v)
    let c = side(x, y)
    if (c[2] > c[0] || c[0] < 125) c = [211, 193, 155]
    return shade(c, 0.97 + 0.07 * sin(v * pi))
  },
  1024,
  96,
)

const thread = material('Inset thread', 0.88, [48, 42, 43])
const perimeter = material(
  'Outsole edge',
  0.78,
  (u, v) => side(clamp(16 + 989 * u, 35, 986), rubber(clamp(16 + 989 * u, 35, 986)) + 2 + v * 10),
  1024,
  16,
)
const sidewall = spline([
  [0, -7],
  [0.045, -2],
  [0.14, 0],
  [0.195, 0],
  [0.22, -1.6],
  [0.25, 0],
  [0.9, 0],
  [1, -0.6],
])
for (const sign of sides) {
  const at = (u, v) => {
    const x = 16 + 989 * (.5-.5*cos(pi*u))
    return [
      x - sidewall(v) * smooth(120, 16, x) + sidewall(v) * smooth(915, 1005, x),
      mix(upperEdge(x), rubber(x), v),
      center(x) + sign * width(x, 16, 1005) * (1 + sidewall(v) / 155), (x-16)/989,v,
    ]
  }
  patch('Midsole', band, 180, 32, at, sign > 0)
  patch(
    'Seam',
    thread,
    180,
    3,
    (u, v) => {
      const [x, y, z] = at(u, 0.201 + 0.045 * v)
      return [x, y, z + sign * 0.95]
    },
    sign > 0,
  )
  patch(
    'Tread blocks',
    perimeter,
    574,
    4,
    (u, v) => {
      const x = 16 + 989 * u,
        gap = 2.8 * smooth(0.42, 0.5, abs(((x / 34) % 1) - 0.5)) * smooth(250, 290, x)
      return [
        x,
        mix(rubber(x), floor(x) - gap, v),
        center(x) + sign * width(x, 16, 1005) * (1 - (0.6 + gap + 3 * v * v) / 155),
      ]
    },
    sign > 0,
  )
}
const span = (u, v) => {
  const x = 16 + 989 * u
  return [x, center(x) + (v * 2 - 1) * width(x, 16, 1005)]
}
patch('Welt', band, 180, 8, (u, v) => {
  const [x, z] = span(u, v)
  return [x, upperEdge(x) + 0.4, z, u, 0.035]
})
const treadWidth = spline([
  [43, 79],
  [110, 87],
  [225, 93],
  [310, 87],
  [365, 68],
  [430, 69],
  [495, 71],
  [559, 71],
])
const treadMid = spline([
  [43, 396],
  [136, 390],
  [245, 384],
  [340, 385],
  [410, 392],
  [500, 403],
  [559, 407],
])
const treadColor = (u, v) => {
  const x = 46 + 509 * u
  const c = bottom(
    x,
    treadMid(x) - (v * 2 - 1) * treadWidth(x) * arc((x - 42) / 78) * arc((559 - x) / 73) * 0.962,
  )
  return c[0] > 85 || c[2] < c[0] * 1.12 ? [36, 44, 95] : shade(c, 1.12)
}
const tread = material('Pivot rings', 0.78, treadColor, 768, 288)
patch(
  'Rubber outsole',
  tread,
  238,
  90,
  (u, v) => {
    const [x, z] = span(u, v)
    const depth = 4.7 * smooth(62, 19, treadColor(u, v)[1]) * smooth(.02,.09,v)*smooth(.98,.91,v)
    return [x, floor(x) - depth, center(x) + (z - center(x)) * 0.98]
  },
  true,
)


buildUpper({side,top,center,breadth,upperEdge,width,arc})
await write()
