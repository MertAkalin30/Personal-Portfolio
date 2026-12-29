import * as T from 'three'
import { environment, contactShadow } from './environment'
import { lighting } from './lighting'
import { loadShoe } from './model'
import { exhibit } from './config'

export async function createWorld(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 50)
  const shoe = await loadShoe()
  canvas.dataset.model = shoe.userData.source
  const lights = lighting(scene, renderer)
  const { values, shelf } = environment(scene)
  shelf.position.set(...exhibit.shelf)
  const pivot = new T.Group()
  pivot.add(shoe)
  shoe.position.y = -exhibit.pivotHeight
  pivot.rotation.set(...exhibit.displayRotation)
  pivot.position.copy(shelf.position)
  pivot.position.y += exhibit.pivotHeight
  const shadow = contactShadow()
  shadow.rotation.z = exhibit.displayRotation[1]
  shelf.add(shadow)
  scene.add(pivot)
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3500000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const width = Math.max(5.85, Math.min(8.3, 5.5 * camera.aspect), 4.6 * camera.aspect)
    camera.fov = (2 * Math.atan(width / camera.aspect / 22) * 180) / Math.PI
    camera.updateProjectionMatrix()
    values.ratio.value = w / h
    values.span.value = 6.6 / width
    const scale = Math.min(1, width / 7.6)
    shelf.scale.x = scale
    shadow.scale.x = 1 / scale
    values.span.value *= scale
  }
  resize()
  window.addEventListener('resize', resize)
  return { scene, renderer, camera, lights, pivot, shelf, values, shadow }
}

export type World = Awaited<ReturnType<typeof createWorld>>
