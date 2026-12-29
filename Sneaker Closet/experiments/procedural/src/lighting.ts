import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export function lighting(scene: T.Scene, renderer: T.WebGLRenderer) {
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const studio = pmrem.fromScene(room, 0.04)
  scene.environment = studio.texture
  scene.environmentIntensity = 0.32
  room.dispose()
  pmrem.dispose()
  const key = new T.DirectionalLight(0xfff6e9, 2.2)
  key.position.set(-3, 6, 3)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 14 })
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.012
  key.shadow.radius = 4
  const rim = new T.DirectionalLight(0xfff5e5, 1.6)
  rim.position.set(1, 3, -4)
  const fill = new T.DirectionalLight(0xdce5ff, 0.65)
  fill.position.set(3, 1, 4)
  scene.add(key, rim, fill)
  return { key, studio }
}
