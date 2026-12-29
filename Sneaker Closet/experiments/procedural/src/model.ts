import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { exhibit } from './config'

function grain() {
  const data = Uint8Array.from({ length: 256 * 256 }, () => Math.random() * 255)
  const map = new T.DataTexture(data, 256, 256, T.RedFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

async function prepare(path: string, study: boolean) {
  const config = exhibit.model
  const response = await fetch(path)
  if (!response.ok || response.headers.get('content-type')?.includes('text/html'))
    throw Error('Missing asset')
  const data = await response.arrayBuffer()
  const { scene } = await new GLTFLoader().parseAsync(data, new URL('.', response.url).href)
  const aligned = new T.Group()
  aligned.rotation.set(...config.rotation)
  aligned.add(scene)
  const bounds = new T.Box3().setFromObject(aligned, true)
  const size = bounds.getSize(new T.Vector3())
  if (!Number.isFinite(size.x + size.y + size.z) || Math.min(...size.toArray()) <= 0)
    throw Error('Invalid sneaker bounds')
  const k = (4 / size.x) * config.scale
  const center = bounds.getCenter(new T.Vector3())
  aligned.scale.setScalar(k)
  aligned.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(k)
  aligned.position.add(new T.Vector3(...config.position))
  const group = new T.Group()
  group.add(aligned)
  const seen = new Set<T.Material>()
  const noise = study ? grain() : null
  scene.traverse((child) => {
    if (!(child instanceof T.Mesh)) return
    if (!(child instanceof T.SkinnedMesh) && !child.morphTargetInfluences) {
      if (!child.geometry.boundsTree) computeBoundsTree.call(child.geometry)
      child.raycast = acceleratedRaycast
    }
    child.castShadow = child.receiveShadow = true
    for (const m of [child.material].flat()) {
      if (!(m instanceof T.MeshStandardMaterial) || seen.has(m)) continue
      seen.add(m)
      m.roughness = T.MathUtils.clamp(m.roughness * config.roughnessMultiplier, 0, 1)
      m.color.multiplyScalar(config.brightness)
      if (m.map) m.map.anisotropy = 4
      if (noise && m.map) {
        m.map.wrapS = m.map.wrapT = T.ClampToEdgeWrapping
        m.bumpMap = noise.clone()
        const { width, height } = m.map.image as ImageBitmap
        m.bumpMap.repeat.set(width / 115, height / 115)
        m.bumpScale = 0.0025
      }
    }
  })
  group.userData.source = path
  return group
}

export async function loadShoe() {
  const { path, fallback } = exhibit.model
  try {
    return await prepare(path, path === fallback)
  } catch {
    if (path === fallback) throw Error('Unable to load model')
    return prepare(fallback, true)
  }
}
