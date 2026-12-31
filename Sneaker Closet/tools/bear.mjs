// Bakes the plush bear that cheers on the rug. Its raised arm is a second
// picture, so that it can wave. Run npm run bear after changing it.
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

const bear = await page.evaluate(async () => {
  const T = await import('/three/three.module.js')
  const [width, height] = [1400, 1600]
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(width, height)
  renderer.toneMapping = T.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(19, width / height, 0.1, 50)
  camera.position.set(0.5, 2.2, 10)
  camera.lookAt(0, 1.25, 0)
  camera.updateMatrixWorld()

  // The same seeded noise every run, so the fur does not change between builds.
  let seed = 7
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647

  const body = new T.Group()
  const arm = new T.Group()
  scene.add(body, arm)

  // A stuffed shape with a short pile: the skin, then thousands of fibers.
  const strand = new T.ConeGeometry(0.0055, 1, 3, 1, true).translate(0, 0.5, 0)
  const plush = (parent, color, position, scale, rotation = [0, 0, 0], pile = 0.045) => {
    const mesh = new T.Mesh(
      new T.SphereGeometry(1, 96, 72),
      new T.MeshStandardMaterial({ color, roughness: 1 }),
    )
    mesh.position.set(...position)
    mesh.scale.set(...scale)
    mesh.rotation.set(...rotation)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    mesh.updateMatrix()
    const [a, b, c] = scale
    const count = Math.round(52000 * ((a * b + b * c + a * c) / 3))
    const fur = new T.InstancedMesh(
      strand,
      new T.MeshStandardMaterial({ color: '#fff', roughness: 1 }),
      count,
    )
    const dummy = new T.Object3D()
    const tint = new T.Color()
    const up = new T.Vector3(0, 1, 0)
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count
      const ring = Math.sqrt(1 - y * y)
      const d = new T.Vector3(Math.cos(i * 2.39996) * ring, y, Math.sin(i * 2.39996) * ring)
      const normal = new T.Vector3(d.x / a, d.y / b, d.z / c)
        .applyEuler(mesh.rotation)
        .normalize()
      dummy.position.copy(d).applyMatrix4(mesh.matrix)
      normal.x += (random() - 0.5) * 1.1
      normal.y += (random() - 0.5) * 1.1 - 0.35
      normal.z += (random() - 0.5) * 1.1
      dummy.quaternion.setFromUnitVectors(up, normal.normalize())
      dummy.scale.set(1, pile * (0.6 + random() * 0.8), 1)
      dummy.updateMatrix()
      fur.setMatrixAt(i, dummy.matrix)
      fur.setColorAt(i, tint.set(color).multiplyScalar(0.85 + random() * 0.4))
    }
    fur.receiveShadow = true
    parent.add(fur)
  }
  const gloss = (color, position, scale, roughness = 0.12) => {
    const mesh = new T.Mesh(
      new T.SphereGeometry(1, 48, 32),
      new T.MeshPhysicalMaterial({ color, roughness, clearcoat: 1 }),
    )
    mesh.position.set(...position)
    mesh.scale.set(...scale)
    mesh.castShadow = true
    body.add(mesh)
  }

  const [brown, cream, pad] = ['#8a5328', '#d9b680', '#c99a63']
  // Legs and feet.
  for (const s of [-1, 1]) {
    plush(body, brown, [s * 0.36, 0.4, 0], [0.27, 0.4, 0.29], [0, 0, s * 0.14])
    plush(body, brown, [s * 0.43, 0.17, 0.16], [0.28, 0.17, 0.38], [0, s * 0.16, 0])
    plush(body, pad, [s * 0.485, 0.17, 0.5], [0.17, 0.115, 0.055], [0, s * 0.16, 0], 0.016)
  }
  // Trunk, belly, head, ears.
  plush(body, brown, [0, 0.98, 0], [0.57, 0.65, 0.47])
  plush(body, cream, [0, 0.91, 0.29], [0.35, 0.44, 0.22], [0, 0, 0], 0.028)
  plush(body, brown, [0, 1.93, 0.04], [0.59, 0.52, 0.5])
  for (const s of [-1, 1]) {
    plush(body, brown, [s * 0.44, 2.36, -0.02], [0.215, 0.215, 0.12], [0, 0, 0], 0.04)
    plush(body, cream, [s * 0.43, 2.35, 0.09], [0.12, 0.12, 0.05], [0, 0, 0], 0.02)
  }
  plush(body, cream, [0, 1.78, 0.46], [0.27, 0.205, 0.2], [0, 0, 0], 0.016)
  gloss('#17100d', [0, 1.855, 0.665], [0.095, 0.065, 0.05], 0.28)
  for (const s of [-1, 1]) gloss('#0b0807', [s * 0.205, 2.035, 0.505], [0.055, 0.064, 0.04])
  // Stitched mouth.
  const thread = new T.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.8 })
  const stitch = (points) =>
    body.add(
      new T.Mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
          40,
          0.011,
          8,
        ),
        thread,
      ),
    )
  stitch([[0, 1.8, 0.68], [0, 1.715, 0.672]])
  stitch([[-0.125, 1.735, 0.64], [-0.06, 1.69, 0.668], [0, 1.715, 0.672], [0.06, 1.69, 0.668], [0.125, 1.735, 0.64]])

  // A knitted scarf in blue with gold stripes.
  const knit = (color) => new T.MeshStandardMaterial({ color, roughness: 0.92 })
  const [blue, gold] = [knit('#1763a8'), knit('#f2ae1c')]
  const wool = (geometry, material, position, rotation = [0, 0, 0], scale = [1, 1, 1]) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(...position)
    mesh.rotation.set(...rotation)
    mesh.scale.set(...scale)
    mesh.castShadow = mesh.receiveShadow = true
    body.add(mesh)
  }
  const collar = [0, 1.475, 0.04]
  wool(new T.TorusGeometry(0.42, 0.115, 24, 120), blue, collar, [Math.PI / 2 + 0.1, 0, 0], [1, 1.02, 1])
  wool(new T.TorusGeometry(0.42, 0.04, 16, 120), gold, [0, 1.475, 0.04], [Math.PI / 2 + 0.1, 0, 0], [1.2, 1.22, 1])
  for (let i = 0; i < 6; i++)
    wool(
      new T.BoxGeometry(0.2, 0.09, 0.07),
      i % 2 ? gold : blue,
      [-0.27 - i * 0.008, 1.34 - i * 0.09, 0.53 - i * 0.002],
      [-0.05, -0.12, -0.08],
    )

  // One arm hangs. The other is raised and waves from the shoulder.
  plush(body, brown, [-0.61, 1.04, 0.07], [0.19, 0.44, 0.2], [0, 0, -0.42])
  plush(body, brown, [-0.77, 0.72, 0.13], [0.19, 0.2, 0.19])
  plush(arm, brown, [0.74, 1.54, 0.06], [0.19, 0.44, 0.2], [0, 0, -0.9])
  plush(arm, brown, [1.02, 1.82, 0.1], [0.23, 0.24, 0.19])
  plush(arm, pad, [1.02, 1.81, 0.28], [0.11, 0.105, 0.04], [0, 0, 0], 0.014)
  for (const [x, y] of [[0.89, 1.95], [1.015, 2.0], [1.14, 1.955]])
    plush(arm, pad, [x, y, 0.245], [0.043, 0.048, 0.03], [0, 0, 0], 0.01)

  const key = new T.DirectionalLight('#ffdcb0', 2.6)
  key.position.set(-2.5, 5, 4)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.8, bottom: -2.4 })
  key.shadow.radius = 5
  key.shadow.bias = -0.0005
  key.shadow.normalBias = 0.02
  const edge = new T.DirectionalLight('#8a86e8', 1.3)
  edge.position.set(5, 3, -3)
  scene.add(key, edge, new T.HemisphereLight('#e8dcf5', '#3a2a20', 0.75))

  const shot = (group) => {
    body.visible = group === body
    arm.visible = group === arm
    renderer.render(scene, camera)
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    canvas.getContext('2d').drawImage(renderer.domElement, 0, 0)
    return canvas
  }
  const layers = [shot(body), shot(arm)]
  // Both pictures are trimmed alike, so that they lie exactly on each other.
  let [x0, y0, x1, y1] = [width, height, 0, 0]
  for (const layer of layers) {
    const { data } = layer.getContext('2d').getImageData(0, 0, width, height)
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        if (data[(y * width + x) * 4 + 3] > 25)
          [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
  }
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1]
  const size = [700, Math.round((700 * h) / w)]
  const pictures = layers.map((layer) => {
    const out = Object.assign(document.createElement('canvas'), { width: size[0], height: size[1] })
    const context = out.getContext('2d')
    context.imageSmoothingQuality = 'high'
    context.drawImage(layer, x0, y0, w, h, 0, 0, ...size)
    return out.toDataURL('image/webp', 0.9)
  })
  const shoulder = new T.Vector3(0.48, 1.33, 0.06).project(camera)
  const percent = (value, from, length) => +(((value - from) / length) * 100).toFixed(1)
  return {
    pictures,
    size,
    shoulder: [
      percent(((shoulder.x + 1) / 2) * width, x0, w),
      percent(((1 - shoulder.y) / 2) * height, y0, h),
    ],
  }
})
for (const [i, name] of ['bear.webp', 'bear-arm.webp'].entries())
  await writeFile('public/studio/' + name, Buffer.from(bear.pictures[i].split(',')[1], 'base64'))
console.log('size', bear.size, 'shoulder %', bear.shoulder)
await browser.close()
