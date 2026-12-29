import * as T from 'three'
import type { World } from './world'
import { details, exhibit } from './config'

export function hotspots(w: World, buttons: HTMLButtonElement[]) {
  const { pivot, camera, renderer } = w
  const ray = new T.Raycaster()
  ray.firstHitOnly = true
  const cam = renderer.domElement
  pivot.updateMatrixWorld()
  // Snap each guide point onto the loaded mesh along its outward normal.
  const markers = details.map(({ point, normal }) => {
    const dir = new T.Vector3(...normal).normalize()
    const p = new T.Vector3(...point)
    p.y -= exhibit.pivotHeight
    const origin = p.clone().addScaledVector(dir, 3)
    ray.set(pivot.localToWorld(origin), dir.clone().applyQuaternion(pivot.quaternion).negate())
    const first = ray.intersectObject(pivot)[0]
    if (first) pivot.worldToLocal(p.copy(first.point))
    return { p, dir }
  })
  function update(active: boolean) {
    markers.forEach(({ p, dir }, i) => {
      const button = buttons[i]
      if (!active) {
        button.hidden = true
        return
      }
      const world = pivot.localToWorld(p.clone())
      const delta = camera.position.clone().sub(world)
      const length = delta.length()
      const ndc = world.clone().project(camera)
      let visible =
        delta.normalize().dot(dir.clone().applyQuaternion(pivot.quaternion)) > 0.06 &&
        Math.abs(ndc.x) < 0.94 &&
        Math.abs(ndc.y) < 0.78
      if (visible) {
        ray.set(camera.position, delta.negate())
        ray.far = length - 0.018
        visible = !ray.intersectObject(pivot).length
      }
      button.hidden = !visible
      if (visible)
        button.style.transform =
          'translate(-50%, -50%) translate(' +
          ((1 + ndc.x) * cam.clientWidth) / 2 +
          'px,' +
          ((1 - ndc.y) * cam.clientHeight) / 2 +
          'px)'
    })
  }
  function frame(i: number) {
    const { rotation, zoom } = details[i]
    const offset = markers[i].p
      .clone()
      .applyEuler(new T.Euler(...rotation))
      .multiplyScalar(-0.45)
    offset.y *= 0.7
    offset.z = 0
    return { rotation, zoom, offset }
  }
  return { update, frame }
}
