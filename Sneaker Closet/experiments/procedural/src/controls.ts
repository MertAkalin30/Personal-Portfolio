import * as T from 'three'
import { exhibit, type XYZ } from './config'

const { clamp, damp } = T.MathUtils
export function inspection(
  canvas: HTMLCanvasElement,
  active: () => boolean,
  wake: () => void,
  exit: () => void,
  reset: () => void,
) {
  const pointers = new Map<number, T.Vector2>()
  const hero = () => new T.Quaternion().setFromEuler(new T.Euler(...exhibit.inspectionRotation))
  const rotation = hero()
  const drift = new T.Vector2()
  const shift = new T.Vector3()
  const targetShift = new T.Vector3()
  let target: T.Quaternion | null = null
  let zoom = 1,
    desired = 1,
    previous = 0
  function orient(angles: XYZ = exhibit.inspectionRotation, scale = 1, focus = new T.Vector3()) {
    if (!active()) return
    drift.set(0, 0)
    target = new T.Quaternion().setFromEuler(new T.Euler(...angles))
    targetShift.copy(focus)
    desired = scale
    wake()
  }
  function clear() {
    pointers.clear()
    drift.set(0, 0)
    target = null
    rotation.copy(hero())
    zoom = desired = 1
    shift.set(0, 0, 0)
    targetShift.set(0, 0, 0)
  }
  function rotate(dx: number, dy: number) {
    target = null
    targetShift.set(0, 0, 0)
    const change = new T.Quaternion().setFromEuler(new T.Euler(dy, dx, 0))
    rotation.premultiply(change).normalize()
    wake()
  }
  function magnify(factor: number) {
    desired = clamp(desired * factor, 0.72, 1.8)
    wake()
  }
  function tick(dt: number, instant: boolean) {
    if (instant) dt = 2
    zoom = damp(zoom, desired, 11, dt)
    shift.lerp(targetShift, 1 - Math.exp(-9 * dt))
    if (target) {
      rotation.slerp(target, 1 - Math.exp(-8 * dt))
      if (rotation.angleTo(target) < 0.001) {
        rotation.copy(target)
        target = null
      }
    }
    if (!pointers.size && !instant && drift.length() > 0.02) {
      rotate(drift.x * dt, drift.y * dt)
      drift.multiplyScalar(Math.exp(-6 * dt))
    }
    if (target || Math.abs(desired - zoom) > 0.0005 || shift.distanceTo(targetShift) > 0.001) wake()
  }
  canvas.onpointerdown = (e) => {
    if (!active() || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
    previous = e.timeStamp
    drift.set(0, 0)
    target = null
    canvas.style.cursor = 'grabbing'
  }
  const separation = () => {
    const [a, b] = [...pointers.values()]
    return Math.max(1, a.distanceTo(b))
  }
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId)
    if (!active() || !p) return
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    const before = pointers.size === 2 ? separation() : 0
    p.set(e.clientX, e.clientY)
    if (before) magnify(separation() / before)
    if (pointers.size === 1) {
      const scale = 4.8 / Math.min(canvas.clientWidth * 1.35, canvas.clientHeight)
      rotate(dx * scale, dy * scale)
      drift
        .set(dx, dy)
        .multiplyScalar((scale * 620) / Math.max(12, e.timeStamp - previous))
        .clampLength(0, 2.7)
    }
    previous = e.timeStamp
  })
  function release(e: PointerEvent) {
    pointers.delete(e.pointerId)
    if (!pointers.size && active()) {
      canvas.style.cursor = 'grab'
      if (e.timeStamp - previous > 95) drift.set(0, 0)
      wake()
    }
  }
  canvas.onlostpointercapture = release
  canvas.onpointercancel = release
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!active()) return
      e.preventDefault()
      magnify(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -240, 240) * 0.0014))
    },
    { passive: false },
  )
  window.addEventListener('keydown', (e) => {
    if (!active()) return
    if (e.key === 'Escape') exit()
    if (e.key === 'r') reset()
    if (e.key === 'ArrowLeft') rotate(-0.2, 0)
    if (e.key === 'ArrowRight') rotate(0.2, 0)
    if (e.key === 'ArrowDown') rotate(0, 0.2)
    if (e.key === 'ArrowUp') rotate(0, -0.2)
    if (e.key === '+' || e.key === '=') magnify(1.12)
    if (e.key === '-') magnify(1 / 1.12)
  })
  return {
    rotation,
    shift,
    tick,
    clear,
    orient,
    get zoom() {
      return zoom
    },
  }
}
