// Bakes the room pictures: the framed photograph, the rug and the
// ball basket. Run npm run room after changing a source.
import { chromium } from 'playwright-core'
import { readFile, writeFile } from 'node:fs/promises'

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const page = await browser.newPage()
page.on('pageerror', (error) => console.error(error.message))
await page.route('http://room.local/**', async (route) => {
  const name = new URL(route.request().url()).pathname
  if (name === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
  const file = name.startsWith('/three') ? 'node_modules/three/build' + name.slice(6) : '.' + name
  await route.fulfill({
    contentType: name.endsWith('.js') ? 'text/javascript' : undefined,
    body: await readFile(file),
  })
})
await page.goto('http://room.local/')
const save = async (name, data) =>
  writeFile('public/studio/' + name, Buffer.from(data.split(',')[1], 'base64'))

const alps = await page.evaluate(async () => {
  const load = async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    return image
  }
  const canvas = (width, height) => {
    const element = document.createElement('canvas')
    Object.assign(element, { width, height })
    const context = element.getContext('2d')
    context.imageSmoothingQuality = 'high'
    return [element, context]
  }
  // The supplied photograph, pixel for pixel. Only its height is trimmed to the
  // shape of the frame, keeping the mountainside, the lodge and the reflections.
  const photo = await load('/assets/references/swiss-alps-winter.png')
  const [print, b] = canvas(photo.width, Math.round(photo.width / 1.921))
  b.drawImage(photo, 0, -Math.round((photo.height - print.height) * 0.42))
  return print.toDataURL('image/webp', 0.95)
})
await save('alps.webp', alps)

const rug = await page.evaluate(() => {
  const [width, height] = [2320, 906]
  const make = () => Object.assign(document.createElement('canvas'), { width, height })
  const flat = make()
  const c = flat.getContext('2d')
  const [blue, gold] = ['#0c4a88', '#f0ad1c']
  c.fillStyle = blue
  c.fillRect(0, 0, width, height)
  c.strokeStyle = gold
  c.lineWidth = 15
  c.strokeRect(62, 62, width - 124, height - 124)

  // Block letters with cut corners, drawn on a 10 x 12 grid.
  const letters = {
    U: [
      [
        [0, 0],
        [5, 0],
        [5, 2.2],
        [3.9, 2.2],
        [3.9, 8.4],
        [4.9, 9.5],
        [6.1, 9.5],
        [7.1, 8.4],
        [7.1, 2.2],
        [6, 2.2],
        [6, 0],
        [11, 0],
        [11, 2.2],
        [9.9, 2.2],
        [9.9, 9.6],
        [7.5, 12],
        [3.5, 12],
        [1.1, 9.6],
        [1.1, 2.2],
        [0, 2.2],
      ],
    ],
    C: [
      [
        [2.4, 0],
        [7.2, 0],
        [9.6, 2.4],
        [9.6, 4.4],
        [6.8, 4.4],
        [6.8, 3.5],
        [5.8, 2.5],
        [3.9, 2.5],
        [2.9, 3.5],
        [2.9, 8.5],
        [3.9, 9.5],
        [5.8, 9.5],
        [6.8, 8.5],
        [6.8, 7.6],
        [9.6, 7.6],
        [9.6, 9.6],
        [7.2, 12],
        [2.4, 12],
        [0, 9.6],
        [0, 2.4],
      ],
    ],
    L: [
      [
        [0, 0],
        [5.1, 0],
        [5.1, 2.2],
        [3.9, 2.2],
        [3.9, 9.7],
        [6.5, 9.7],
        [6.5, 7.6],
        [9, 7.6],
        [9, 12],
        [0, 12],
        [0, 9.8],
        [1.1, 9.8],
        [1.1, 2.2],
        [0, 2.2],
      ],
    ],
    A: [
      [
        [3.9, 0],
        [7.5, 0],
        [10.5, 9.8],
        [11.4, 9.8],
        [11.4, 12],
        [6.9, 12],
        [6.9, 9.8],
        [7.6, 9.8],
        [7.2, 8.4],
        [4.2, 8.4],
        [3.8, 9.8],
        [4.5, 9.8],
        [4.5, 12],
        [0, 12],
        [0, 9.8],
        [0.9, 9.8],
      ],
      [
        [5.7, 3.1],
        [4.8, 6.3],
        [6.6, 6.3],
      ],
    ],
  }
  const unit = 38
  const gap = 1.7
  const advance = { U: 11, C: 9.6, L: 9, A: 11.4 }
  const word = [...'UCLA']
  let pen = (width / unit - word.reduce((sum, l) => sum + advance[l] + gap, -gap)) / 2
  const top = (height / unit - 12) / 2
  c.fillStyle = gold
  for (const letter of word) {
    c.beginPath()
    for (const outline of letters[letter]) {
      outline.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo']((pen + x) * unit, (top + y) * unit))
      c.closePath()
    }
    c.fill('evenodd')
    pen += advance[letter] + gap
  }

  // Woven wool: threads pass over and under each other. Each crossing takes one
  // color, slightly off its neighbors, so the letters step along the weave.
  const source = c.getImageData(0, 0, width, height).data
  const out = make()
  const o = out.getContext('2d')
  const image = o.createImageData(width, height)
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const soft = (cells) => {
    const small = Object.assign(document.createElement('canvas'), {
      width: cells,
      height: Math.ceil(cells / 2.2),
    })
    const sc = small.getContext('2d')
    const noise = sc.createImageData(small.width, small.height)
    for (let i = 0; i < noise.data.length; i += 4) noise.data.set([random() * 255, 0, 0, 255], i)
    sc.putImageData(noise, 0, 0)
    const large = make().getContext('2d')
    large.imageSmoothingQuality = 'high'
    large.drawImage(small, 0, 0, width, height)
    return large.getImageData(0, 0, width, height).data
  }
  const [broad, patch] = [soft(9), soft(70)]
  const knot = 8
  const columns = Math.ceil(width / knot) + 1
  const tone = Array.from({ length: columns * (Math.ceil(height / knot) + 1) }, () => random())
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const row = Math.floor(y / knot)
      const column = Math.floor(x / knot)
      const at = (y * width + x) * 4
      const sx = Math.max(0, Math.min(width - 1, column * knot + knot / 2))
      const sy = Math.min(height - 1, row * knot + knot / 2)
      const from = (Math.floor(sy) * width + Math.floor(sx)) * 4
      const u = (x % knot) / knot - 0.5
      const v = (y % knot) / knot - 0.5
      // Round across the thread, dipping where it goes under the next one.
      const [along, across] = (row + column) % 2 ? [u, v] : [v, u]
      const thread = 1.14 - 1.7 * across * across - 0.7 * along * along - 0.1 * v
      const twist = 1 + 0.05 * Math.sin((along + across * 0.7) * 19)
      const light =
        thread *
        twist *
        (0.84 + 0.3 * tone[row * columns + column]) *
        (0.88 + (0.14 * broad[at]) / 255 + (0.14 * patch[at]) / 255) *
        (0.95 + 0.1 * random())
      const edge = Math.min(x, y, width - 1 - x, height - 1 - y)
      const bound = edge < 16 ? 0.62 + 0.24 * Math.sin((edge / 16) * Math.PI) : 1
      for (let k = 0; k < 3; k++) image.data[at + k] = source[from + k] * light * bound
      image.data[at + 3] = 255
    }
  o.putImageData(image, 0, 0)
  return out.toDataURL('image/webp', 0.88)
})
await save('rug.webp', rug)

const basket = await page.evaluate(async () => {
  const T = await import('/three/three.module.js')
  const [width, height] = [2400, 1360]
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  renderer.setSize(width, height)
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(17, width / height, 0.1, 50)
  camera.position.set(-0.7, 2.25, 9.6)
  camera.lookAt(0.06, 0.7, 0)

  // A dark room with two picture lights and a cool window, for reflections.
  const studio = new T.Scene()
  studio.background = new T.Color('#0c0a0c')
  const panel = (color, strength, size, position) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(...size),
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(strength),
        side: T.DoubleSide,
      }),
    )
    mesh.position.set(...position)
    mesh.lookAt(0, 0, 0)
    studio.add(mesh)
  }
  panel('#ffdcae', 9, [5, 1.6], [-3, 6, 3])
  panel('#ffdcae', 5, [3, 1.2], [4, 6, 2])
  panel('#5e63b8', 1.1, [4, 5], [8, 2, 1])
  panel('#4a3a30', 0.8, [16, 3], [0, -5, 4])
  scene.environment = new T.PMREMGenerator(renderer).fromScene(studio, 0.03).texture
  scene.environmentIntensity = 0.62

  const step = (a, b, n) => {
    const t = Math.max(0, Math.min(1, (n - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
  const texture = (paint, w = 3072, h = 1536) => {
    const make = () => Object.assign(document.createElement('canvas'), { width: w, height: h })
    const [color, bump, rough] = [make(), make(), make()]
    const contexts = [color, bump, rough].map((canvas) => canvas.getContext('2d'))
    const images = contexts.map((context) => context.createImageData(w, h))
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const { rgb, level, gloss } = paint(x / w, y / h)
        const at = (y * w + x) * 4
        images[0].data.set([...rgb, 255], at)
        images[1].data.set([level, level, level, 255], at)
        images[2].data.set([0, gloss, 0, 255], at)
      }
    contexts.forEach((context, i) => context.putImageData(images[i], 0, 0))
    const [map, bumpMap, roughnessMap] = [color, bump, rough].map((canvas) => {
      const result = new T.CanvasTexture(canvas)
      result.anisotropy = 16
      result.wrapS = T.RepeatWrapping
      return result
    })
    map.colorSpace = T.SRGBColorSpace
    return { map, bumpMap, roughnessMap, roughness: 1 }
  }
  const direction = (u, v) => {
    const [phi, theta] = [u * Math.PI * 2, v * Math.PI]
    return [-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta)]
  }
  // Raised grain with no poles, because it is sampled in space.
  const grain = ([x, y, z], scale) =>
    Math.sin(x * scale + 2.1 * Math.sin(y * 17)) *
    Math.sin(y * scale + 1.7 * Math.sin(z * 19)) *
    Math.sin(z * scale + 1.9 * Math.sin(x * 15))
  const solid = (material, geometry, parent = scene) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  // Sink the seams into the surface itself, so that light rolls into them.
  const ball = (radius, seam, depth, material) => {
    const geometry = new T.SphereGeometry(1, 640, 400)
    const position = geometry.attributes.position
    const p = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).normalize()
      p.multiplyScalar(radius * (1 - depth * seam([p.x, p.y, p.z])))
      position.setXYZ(i, p.x, p.y, p.z)
    }
    geometry.computeVertexNormals()
    return solid(new T.MeshPhysicalMaterial(material), geometry)
  }

  // Two great circles and a closed curve around either side make eight panels.
  const channel = ([x, y, z]) => {
    const side = Math.abs(x) - (0.62 + 0.13 * z * z)
    return Math.min(Math.abs(x), Math.abs(y), Math.abs(side) * 0.8)
  }
  const orange = ball(0.6, (d) => 1 - step(0.004, 0.026, channel(d)), 0.016, {
    ...texture((u, v) => {
      const d = direction(u, v)
      const line = 1 - step(0.013, 0.018, channel(d))
      const g = grain(d, 150)
      const wear = 0.5 + 0.5 * Math.sin(d[0] * 5 + 2 * Math.sin(d[1] * 4 + d[2] * 3))
      const skin = mix([186, 88, 34], [160, 70, 26], 0.45 * wear + 0.25 * (0.5 - g))
      return {
        rgb: mix(skin, [20, 17, 16], line),
        level: line ? 110 : 150 + 85 * step(-0.05, 0.32, g),
        gloss: line ? 150 : 158 - 26 * g,
      }
    }),
    bumpScale: 1.5,
  })
  orange.position.set(-0.86, 0.645, 0)
  orange.rotation.set(0.42, 0.5, -0.3)

  // Truncated icosahedron: every direction belongs to its nearest flat face.
  const golden = (1 + Math.sqrt(5)) / 2
  const [pentagons, hexagons] = [[], []]
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      pentagons.push([0, s, t * golden], [s, t * golden, 0], [t * golden, 0, s])
      hexagons.push([0, s / golden, t * golden], [s / golden, t * golden, 0])
      hexagons.push([t * golden, 0, s / golden], [s, t, 1], [s, t, -1])
    }
  const faces = [
    ...pentagons.map((n) => [n, 2.32744, true]),
    ...hexagons.map((n) => [n, 2.26728, false]),
  ].map(([n, distance, dark]) => ({ n: n.map((k) => k / Math.hypot(...n) / distance), dark }))
  const panelAt = (d) => {
    let [best, second, dark] = [0, 0, false]
    for (const face of faces) {
      const reach = face.n[0] * d[0] + face.n[1] * d[1] + face.n[2] * d[2]
      if (reach > best) [second, best, dark] = [best, reach, face.dark]
      else if (reach > second) second = reach
    }
    return { gap: best - second, dark }
  }
  const white = ball(0.55, (d) => 1 - step(0, 0.011, panelAt(d).gap), 0.011, {
    ...texture((u, v) => {
      const d = direction(u, v)
      const { gap, dark } = panelAt(d)
      const seam = 1 - step(0.0008, 0.0032, gap)
      const scuff = 0.5 + 0.5 * Math.sin(d[0] * 9 + 3 * Math.sin(d[1] * 7) + d[2] * 6)
      const skin = dark ? [21, 22, 25] : mix([232, 231, 226], [214, 211, 203], scuff * 0.6)
      return {
        rgb: mix(skin, dark ? [10, 10, 12] : [92, 90, 88], seam),
        level: 190 + 10 * grain(d, 210),
        gloss: 105 + 40 * seam + 14 * scuff,
      }
    }),
    bumpScale: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
  })
  white.position.set(0.31, 0.595, 0.03)
  white.rotation.set(0.28, 0.42, 0.16)

  // Between an ellipse and two arcs: full in the middle, pointed at the tips.
  const football = new T.Group()
  const [half, girth] = [0.735, 0.425]
  const rho = (half * half + girth * girth) / (2 * girth)
  const outline = (t) => {
    const arc = Math.sqrt(rho * rho - (t * half) ** 2) - (rho - girth)
    const ellipse = girth * Math.sqrt(Math.max(0, 1 - t * t))
    return Math.max(0.0001, arc * 0.62 + ellipse * 0.38)
  }
  const profile = Array.from({ length: 241 }, (_, i) => {
    const t = -Math.cos((i / 240) * Math.PI)
    return new T.Vector2(outline(t), t * half)
  })
  const hide = new T.LatheGeometry(profile, 256)
  solid(
    new T.MeshPhysicalMaterial({
      ...texture((u, v) => {
        const t = -Math.cos(v * Math.PI)
        const around = u * Math.PI * 2
        const r = outline(-t)
        const d = [Math.cos(around) * r * 2, -t * 1.5, Math.sin(around) * r * 2]
        const quarter = Math.abs(((((u * 4) % 1) + 1.5) % 1) - 0.5) * r
        const seam = 1 - step(0.002, 0.007, Math.abs(quarter - 0.0) + (r < 0.05 ? 1 : 0))
        const band = 1 - step(0.032, 0.037, Math.abs(Math.abs(t) - 0.69))
        const g = grain(d, 120)
        const skin = mix([112, 54, 29], [84, 37, 20], 0.5 - 0.5 * g)
        return {
          rgb: mix(mix(skin, [222, 216, 203], band), [38, 20, 13], seam * 0.85),
          level: 150 + 80 * step(-0.05, 0.3, g) * (1 - 0.7 * band) - 90 * seam,
          gloss: 128 - 24 * g + 30 * band,
        }
      }),
      bumpScale: 1.4,
    }),
    hide,
    football,
  )
  const lace = new T.MeshStandardMaterial({ color: '#ece7da', roughness: 0.68 })
  const on = (t, lift) => new T.Vector3(0, t * half, outline(t) + lift)
  const cord = new T.CatmullRomCurve3(
    Array.from({ length: 13 }, (_, i) => on(-0.3 + i * 0.05, 0.008)),
  )
  solid(lace, new T.TubeGeometry(cord, 60, 0.0125, 10), football)
  for (let i = 0; i < 8; i++) {
    const t = -0.27 + i * 0.077
    const r = outline(t)
    const wrap = new T.CatmullRomCurve3(
      [-0.17, -0.1, 0, 0.1, 0.17].map((angle) => {
        const reach = r + (Math.abs(angle) > 0.15 ? -0.006 : 0.016)
        return new T.Vector3(Math.sin(angle) * reach, t * half, Math.cos(angle) * reach)
      }),
    )
    solid(lace, new T.TubeGeometry(wrap, 24, 0.0135, 10), football)
  }
  // Turn the laces to the viewer first, then lean the ball on the rim.
  football.rotation.set(-0.1, 0.12, -0.36, 'ZXY')
  football.position.set(1.17, 0.74, 0.02)
  scene.add(football)

  // Plain wire basket, slightly wider at the rim.
  const steel = new T.MeshStandardMaterial({ color: '#141517', metalness: 0.55, roughness: 0.46 })
  const wire = (from, to, radius) => {
    const run = new T.Vector3().subVectors(to, from)
    const rod = solid(steel, new T.CylinderGeometry(radius, radius, run.length(), 14))
    rod.position.copy(from).addScaledVector(run, 0.5)
    rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), run.normalize())
    const joint = solid(steel, new T.SphereGeometry(radius, 12, 10))
    joint.position.copy(from)
  }
  const rim = 0.74
  const point = (u, v, level) => {
    const grow = 0.92 + 0.08 * (level / rim)
    return new T.Vector3(u * 1.6 * grow, level, v * 0.7 * grow)
  }
  const ring = (level, radius) => {
    const c = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([u, v]) => point(u, v, level))
    c.forEach((corner, i) => wire(corner, c[(i + 1) % 4], radius))
  }
  ring(rim, 0.024)
  ring(0.03, 0.02)
  for (const level of [0.21, 0.385, 0.56]) ring(level, 0.0085)
  for (let i = 0; i <= 14; i++) {
    const u = (i / 14) * 2 - 1
    for (const v of [-1, 1]) wire(point(u, v, 0.03), point(u, v, rim), i % 14 ? 0.0085 : 0.02)
    wire(point(u, -1, 0.03), point(u, 1, 0.03), 0.0085)
  }
  for (let i = 1; i < 6; i++) {
    const v = (i / 6) * 2 - 1
    for (const u of [-1, 1]) wire(point(u, v, 0.03), point(u, v, rim), 0.0085)
  }

  const key = new T.DirectionalLight('#ffdcb0', 2.7)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4 })
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.012
  const edge = new T.DirectionalLight('#8a86e8', 0.55)
  edge.position.set(6, 2.5, -1.5)
  const front = new T.DirectionalLight('#e9d9ff', 0.32)
  front.position.set(-2, 1.4, 8)
  scene.add(key, edge, front)

  // Average many positions of the lamp. That is how a wide light casts its
  // shadow: crisp where things touch and soft further away.
  const gl = renderer.getContext()
  const passes = 32
  const sum = new Float32Array(width * height * 4)
  const pixels = new Uint8Array(width * height * 4)
  for (let i = 0; i < passes; i++) {
    const angle = i * 2.39996
    const spread = Math.sqrt((i + 0.5) / passes)
    key.position.set(-1.5 + Math.cos(angle) * spread * 1.9, 6, 3 + Math.sin(angle) * spread * 1.1)
    renderer.render(scene, camera)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    for (let k = 0; k < sum.length; k++) sum[k] += pixels[k]
  }
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  const flat = canvas(width, height)
  const image = new ImageData(width, height)
  let [x0, y0, x1, y1] = [width, height, 0, 0]
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = ((height - 1 - y) * width + x) * 4
      const to = (y * width + x) * 4
      const alpha = sum[from + 3] / passes / 255
      if (!alpha) continue
      for (let k = 0; k < 3; k++) image.data[to + k] = sum[from + k] / passes / alpha
      image.data[to + 3] = alpha * 255
      if (alpha < 0.1) continue
      ;[x0, x1] = [Math.min(x0, x), Math.max(x1, x)]
      ;[y0, y1] = [Math.min(y0, y), Math.max(y1, y)]
    }
  flat.getContext('2d').putImageData(image, 0, 0)
  // Trim to the visible pixels so the CSS box matches the object.
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1]
  const out = canvas(1400, Math.round((1400 * h) / w))
  const context = out.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(flat, x0, y0, w, h, 0, 0, out.width, out.height)
  return { data: out.toDataURL('image/webp', 0.92), size: [out.width, out.height] }
})
await save('basket.webp', basket.data)
console.log('basket', basket.size)
await browser.close()
