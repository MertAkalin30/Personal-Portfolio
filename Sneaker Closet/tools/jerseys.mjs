// Makes the flat back views in public/studio/jersey-<id>.webp from product
// photos that show the back at an angle. The cut and the fabric shading come
// from a jersey that is already flat, the lettering from the photo itself, and
// the colors and trim are measured from the photo.
// Run npm run jerseys, or add an id to make only that one.
import { chromium } from 'playwright-core'
import { readFile, writeFile } from 'node:fs/promises'

// Places on the finished jersey use a 643 x 887 grid with its middle at 321.5.
// letters: where the name and number are in the photo. x lists their left edge,
// the middle of the back and their right edge. Each row gives the height at the
// left edge, how much it sinks by the right edge, and its place on the jersey.
// taper: for a photo taken from close by, the same x at several heights, from 0
// at the first row to 1 at the second.
// trim: stripes from the edge inward, as [width, color].
const jerseys = {
  zion: {
    fabric: '#e3e4ec',
    inks: ['#33489b'],
    // Beside the name in the photo, but not part of it.
    ignore: ['#b81a30'],
    letters: {
      x: [129, 180, 239],
      width: 292,
      rows: [
        [45, 2, 170],
        [152, 5, 455],
      ],
    },
    region: [128, 41, 240, 157],
    collar: [
      [14, '#33489b'],
      [4, '#f4f4f7'],
    ],
    armhole: [
      [4, '#a98a4c'],
      [20, '#e3e4ec'],
    ],
    shoulders: '#b81a30',
    hem: '#2f4597',
  },
  lebron: {
    fabric: '#fbbf18',
    inks: ['#5c3d8f', '#f4f1f4'],
    letters: {
      x: [141, 200, 259],
      width: 246,
      rows: [
        [135, 5, 283],
        [244, 6, 491],
      ],
    },
    region: [138, 74, 262, 253],
    collar: [[17, '#54378a']],
    armhole: [
      [12, '#fbbf18'],
      [9, '#54378a'],
      [9, '#f1eef4'],
    ],
  },
  'curry-blue': {
    fabric: '#1f479f',
    inks: ['#ffc51f'],
    letters: {
      x: [50, 131, 218],
      width: 232,
      rows: [
        [193, 6, 280],
        [351, 7, 475],
      ],
    },
    region: [46, 96, 222, 361],
    collar: [[16, '#ffc51f']],
    armhole: [[25, '#ffc51f']],
  },
  'curry-town': {
    fabric: '#26282c',
    inks: ['#eef0f3'],
    // Seen from closer by, so the lettering narrows on the way down. These are
    // its edges level with the name, and at the top and bottom of the number.
    letters: {
      x: [155.5, 263, 377],
      width: 236,
      rows: [
        [269, 0, 284],
        [482, 6, 487],
      ],
      taper: [
        [-0.37, [159, 271, 389]],
        [0, [155.5, 263, 377]],
        [1, [155.5, 256.5, 361]],
      ],
    },
    region: [150, 142, 384, 494],
    collar: [[16, '#fbdf0a']],
    armhole: [[24, '#26282c']],
    sides: [
      [5, '#eceef0'],
      [3, '#fbdf0a'],
      [3, '#eceef0'],
    ],
  },
  derozan: {
    fabric: '#ce0f2d',
    inks: ['#e2e4ee'],
    letters: {
      x: [248, 500, 765],
      width: 288,
      rows: [
        [478, 26, 283],
        [890, 58, 489],
      ],
    },
    region: [240, 225, 772, 940],
    collar: [
      [6, '#232427'],
      [6, '#c3c5c8'],
      [6, '#232427'],
    ],
    armhole: [
      [19, '#232427'],
      [10, '#c3c5c8'],
    ],
  },
}

const chosen = process.argv[2] ? [process.argv[2]] : Object.keys(jerseys)
if (!chosen.every((id) => jerseys[id])) throw Error('Jerseys: ' + Object.keys(jerseys).join(', '))
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const page = await browser.newPage()
page.on('pageerror', (error) => console.error(error.message))
const data = async (path) => 'data:image/png;base64,' + (await readFile(path)).toString('base64')
const flat = await data('assets/textures/jerseys.png')
for (const id of chosen) {
  const photo = await data(`assets/references/jersey-${id}.png`)
  const result = await page.evaluate(make, { flat, photo, spec: jerseys[id] })
  await writeFile(`public/studio/jersey-${id}.webp`, Buffer.from(result.split(',')[1], 'base64'))
  console.log(id)
}
await browser.close()

async function make({ flat, photo, spec }) {
  const S = 1.5
  const [W, H] = [Math.round(643 * S), Math.round(887 * S)]
  const middle = 321.5
  const load = async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    return image
  }
  const canvas = (width = W, height = H) => {
    const context = Object.assign(document.createElement('canvas'), { width, height }).getContext(
      '2d',
      { willReadFrequently: true },
    )
    context.imageSmoothingQuality = 'high'
    return context
  }
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
  const step = (a, b, n) => {
    const t = Math.max(0, Math.min(1, (n - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }

  // The flat jersey: its outline, and how light falls on plain fabric.
  const sheet = await load(flat)
  const base = canvas()
  base.drawImage(sheet, 1126, 0, 643, 887, 0, 0, W, H)
  const model = base.getImageData(0, 0, W, H).data
  const light = new Float32Array(W * H)
  const plain = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    const [r, g, b, a] = model.slice(i * 4, i * 4 + 4)
    light[i] = (r * 0.3 + g * 0.59 + b * 0.11) / 222
    const [x, y] = [(i % W) / S, Math.floor(i / W) / S]
    const logo = x > 304 && x < 342 && y > 86 && y < 146
    const mark = x > 468 && x < 530 && y > 776 && y < 800
    plain[i] = a > 250 && light[i] > 0.8 && !logo && !mark ? 1 : 0
  }
  // A running mean along rows, then columns, repeated to approach a Gaussian.
  function blur(source, radius) {
    let values = source
    for (let pass = 0; pass < 2; pass++)
      for (const [step, count, line, lines] of [
        [1, W, W, H],
        [W, H, 1, W],
      ]) {
        const out = new Float32Array(W * H)
        for (let n = 0; n < lines; n++) {
          const start = n * line
          let sum = 0
          for (let k = -radius; k < count; k++) {
            if (k + radius < count) sum += values[start + (k + radius) * step]
            if (k - radius - 1 >= 0) sum -= values[start + (k - radius - 1) * step]
            if (k >= 0) out[start + k * step] = sum / (2 * radius + 1)
          }
        }
        values = out
      }
    return values
  }
  // Step back from the dark lettering, then carry the folds across the gaps.
  const near = blur(plain, 5)
  for (let i = 0; i < W * H; i++) plain[i] = near[i] > 0.985 ? 1 : 0
  const lit = light.map((v, i) => v * plain[i])
  const fields = [6, 18, 50, 120].map((r) => [blur(lit, r), blur(plain, r)])
  const fill = (i) => {
    for (const [sum, weight] of fields) if (weight[i] > 0.12) return sum[i] / weight[i]
    return 1
  }
  const folds = blur(
    Float32Array.from(light, (_, i) => fill(i)),
    5,
  )
  const fabric = (i) => {
    // Mesh for the filled parts comes from the open fabric further down.
    let from = i
    for (let tries = 0; !plain[from] && tries < 3; tries++) from += W * Math.round(170 * S)
    const mesh = plain[from] ? light[from] - folds[from] : 0
    return (folds[i] + mesh * 0.8) / 1.0
  }

  const opaque = (x, y) => model[(y * W + x) * 4 + 3] > 128
  const holes = [[], []]
  for (let y = Math.round(83 * S); y < 304 * S; y += 2) {
    let x = 0
    while (!opaque(x, y)) x++
    holes[0].push([x, y])
    x = W - 1
    while (!opaque(x, y)) x--
    holes[1].push([x, y])
  }
  const neck = []
  for (let x = Math.round(233 * S); x < 411 * S; x += 2) {
    let y = 0
    while (!opaque(x, y)) y++
    neck.push([x, y])
  }
  const away = (line, x, y) => {
    let best = Infinity
    for (const [a, b] of line) best = Math.min(best, (a - x) ** 2 + (b - y) ** 2)
    return Math.sqrt(best) / S
  }
  // The left and right side of the body at each height.
  const body = Array.from({ length: H }, (_, y) => {
    let [a, b] = [0, W - 1]
    while (a < W && !opaque(a, y)) a++
    while (b > 0 && !opaque(b, y)) b--
    return [a, b]
  })
  const stripe = (color, stripes, distance) => {
    let edge = 0
    for (const [width, hex] of stripes) edge += width
    if (distance > edge + 1) return color
    let inner = edge
    for (let n = stripes.length - 1; n >= 0; n--) {
      color = mix(color, rgb(stripes[n][1]), 1 - step(inner - 0.5, inner + 0.5, distance))
      inner -= stripes[n][0]
    }
    return color
  }

  // Straighten the lettering: undo the turn sideways and the sinking lines.
  const picture = await load(photo)
  const shot = canvas(picture.width, picture.height)
  shot.drawImage(picture, 0, 0)
  const pixels = shot.getImageData(0, 0, picture.width, picture.height).data
  const cubic = (t) => {
    const n = Math.abs(t)
    return n < 1
      ? 1.5 * n ** 3 - 2.5 * n * n + 1
      : n < 2
        ? -0.5 * n ** 3 + 2.5 * n * n - 4 * n + 2
        : 0
  }
  const sample = (x, y) => {
    const [cx, cy] = [Math.floor(x), Math.floor(y)]
    const out = [0, 0, 0]
    let total = 0
    for (let j = cy - 1; j < cy + 3; j++)
      for (let i = cx - 1; i < cx + 3; i++) {
        const weight = cubic(x - i) * cubic(y - j)
        const at =
          (Math.max(0, Math.min(picture.height - 1, j)) * picture.width +
            Math.max(0, Math.min(picture.width - 1, i))) *
          4
        for (let k = 0; k < 3; k++) out[k] += pixels[at + k] * weight
        total += weight
      }
    return out.map((v) => v / total)
  }
  const { x: across, width, rows, taper } = spec.letters
  const [left, , right] = across
  const [top, bottom] = rows
  const edges = (v) => {
    if (!taper) return across
    const n = Math.max(
      1,
      taper.findIndex(([at], i) => i === taper.length - 1 || at > v),
    )
    const [[from, a], [to, b]] = [taper[n - 1], taper[n]]
    return mix(a, b, (v - from) / (to - from))
  }
  const place = (x, y) => {
    const u = (x - middle) / (width / 2)
    const v = (y - top[2]) / (bottom[2] - top[2])
    const [left, center, right] = edges(v)
    const bend = (left + right - 2 * center) / 2
    const sx = center + ((right - left) / 2) * u + bend * u * u
    const t = (sx - left) / (right - left)
    const high = top[0] + top[1] * t
    const low = bottom[0] + bottom[1] * t
    return [sx, high + (low - high) * v]
  }
  // Decide which dye each point has. Comparing hues keeps folds out of it, and
  // the narrow blend gives clean edges even from a small photo.
  const ignore = spec.ignore ?? []
  const palette = [spec.fabric, ...spec.inks, ...ignore].map(rgb)
  const ink = (sx, sy) => {
    const color = sample(sx, sy)
    const gaps = palette.map((dye) => {
      let best = Infinity
      for (let shade = 0.78; shade <= 1.08; shade += 0.06)
        best = Math.min(best, Math.hypot(...dye.map((v, k) => v * shade - color[k])))
      return best
    })
    const weights = gaps.map((gap, n) => {
      const other = Math.min(...gaps.filter((_, m) => m !== n))
      return step(-0.16, 0.16, (other - gap) / (other + gap + 1))
    })
    const total = weights.reduce((a, b) => a + b, 0) || 1
    return weights.map((w) => w / total)
  }

  const out = canvas()
  const image = out.createImageData(W, H)
  const [x0, y0, x1, y1] = spec.region
  const strength = 1.45
  // Average each dye over about one pixel of the photo, so that enlarging a
  // small one leaves smooth outlines.
  const grain = Math.max(1, Math.round(((width / (right - left)) * S) / 1.6))
  const dyes = spec.inks.map(() => new Float32Array(W * H))
  for (let py = Math.round(120 * S); py < 520 * S; py++)
    for (let px = Math.round(130 * S); px < 515 * S; px++) {
      const [sx, sy] = place(px / S, py / S)
      if (sx <= x0 || sx >= x1 || sy <= y0 || sy >= y1) continue
      const weights = ink(sx, sy)
      dyes.forEach((dye, n) => (dye[py * W + px] = weights[n + 1]))
    }
  dyes.forEach((dye, n) => (dyes[n] = blur(dye, grain)))
  for (let py = 0; py < H; py++)
    for (let px = 0; px < W; px++) {
      const i = py * W + px
      const alpha = model[i * 4 + 3]
      if (!alpha) continue
      const [x, y] = [px / S, py / S]
      let color = rgb(spec.fabric)
      if (spec.shoulders) {
        // Bounded by the seam from the collar to the armhole.
        const from = Math.abs(x - middle)
        const seam = 66 + ((99.5 - from) / (99.5 - 165)) * (170 - 66)
        color = mix(color, rgb(spec.shoulders), 1 - step(seam - 0.7, seam + 0.7, y))
        if (from < 99.5) color = rgb(spec.fabric)
      }
      if (spec.hem) {
        const line = 697 - 9 * ((x - middle) / 236) ** 2
        color = mix(color, rgb(spec.hem), step(line - 0.6, line + 0.6, y))
      }
      dyes.forEach((dye, n) => {
        if (dye[i] > 0.02) color = mix(color, palette[n + 1], step(0.3, 0.7, dye[i]))
      })
      let shade = Math.max(0.3, fabric(i)) ** strength
      if (y < 345) {
        const hole = away(holes[x < middle ? 0 : 1], px, py)
        color = stripe(color, spec.armhole, hole)
        const seam = spec.armhole.reduce((sum, [w]) => sum + w, 0)
        shade *=
          1 - 0.2 * Math.exp(-(((hole - seam - 0.8) / 0.9) ** 2)) - 0.16 * Math.exp(-hole / 2.2)
      }
      if (y < 110) {
        const collar = away(neck, px, py)
        color = stripe(color, spec.collar, collar)
        const seam = spec.collar.reduce((sum, [w]) => sum + w, 0)
        shade *=
          1 - 0.2 * Math.exp(-(((collar - seam - 0.8) / 0.9) ** 2)) - 0.12 * Math.exp(-collar / 2)
      }
      if (spec.sides && y > 326) {
        // Straight past small folds, and off the curve of the hem.
        const near = body.slice(Math.min(py, 790 * S) - 15, Math.min(py, 790 * S) + 16)
        const mean = (n) => near.reduce((sum, edge) => sum + edge[n], 0) / near.length
        const side = Math.min(px - mean(0), mean(1) - px) / S
        color = stripe(color, spec.sides, side)
        const seam = spec.sides.reduce((sum, [w]) => sum + w, 0)
        shade *= 1 - 0.2 * Math.exp(-(((side - seam - 0.8) / 0.9) ** 2))
      }
      // The stitched hem.
      const hem = 822 + 12 * (1 - ((x - middle) / 236) ** 2)
      shade *= 1 - 0.13 * Math.exp(-(((y - hem + 14) / 1) ** 2))
      for (let k = 0; k < 3; k++) image.data[i * 4 + k] = color[k] * shade
      image.data[i * 4 + 3] = alpha
    }
  out.putImageData(image, 0, 0)
  // Every jersey carries the same league badge.
  out.save()
  out.beginPath()
  out.roundRect(311.6 * S, 92.6 * S, 22.6 * S, 46.8 * S, 4 * S)
  out.clip()
  out.drawImage(base.canvas, 0, 0)
  out.restore()
  return out.canvas.toDataURL('image/webp', 0.92)
}
