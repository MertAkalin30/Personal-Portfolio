import { hotspots } from './hotspots'
import { inspection } from './controls'
import * as T from 'three'
import type { World } from './world'
import { exhibit } from './config'

export type Mode = 'shelf' | 'pulling' | 'inspect' | 'returning'
export const ease = (x: number) => x * x * x * (10 + x * (6 * x - 15))
export const limit = (n: number) => T.MathUtils.clamp(n, 0, 1)
const lerp = T.MathUtils.lerp

export function motion(
  w: World,
  onMode: (mode: Mode) => void,
  buttons: HTMLButtonElement[],
  onDetail: (i: number) => void,
) {
  const { scene, camera, renderer, pivot, shelf, values, shadow, lights } = w
  const canvas = renderer.domElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const intro = performance.now()
  const start = new T.Quaternion().setFromEuler(new T.Euler(...exhibit.displayRotation))
  const pins = hotspots(w, buttons)
  let selected = -1,
    focus = 0
  function detail(i: number) {
    if (mode !== 'inspect') return
    onDetail((selected = i))
    if (i < 0) controls.orient()
    else {
      const { rotation, zoom, offset } = pins.frame(i)
      controls.orient(rotation, zoom, offset)
    }
  }
  const controls = inspection(
    canvas,
    () => mode === 'inspect',
    wake,
    () => (selected < 0 ? back() : detail(-1)),
    () => detail(-1),
  )
  function back() {
    if (mode === 'inspect') {
      canvas.style.cursor = 'default'
      onDetail((selected = -1))
      change('returning')
    }
  }
  let mode: Mode = 'shelf',
    hovered = false,
    glow = 0,
    time = intro,
    last = intro,
    raf = 0
  function wake() {
    if (!raf) raf = requestAnimationFrame(frame)
  }
  function change(next: Mode) {
    mode = next
    onMode(mode)
    time = performance.now()
    wake()
  }
  function select() {
    if (mode !== 'shelf') return
    hovered = false
    canvas.style.cursor = 'default'
    canvas.removeAttribute('data-hover')
    controls.clear()
    change('pulling')
  }
  function frame(now: number) {
    raf = 0
    const dt = T.MathUtils.clamp((now - last) / 1000, 0.001, 0.06)
    last = now
    const instant = reduced.matches
    const progress = instant ? 1 : limit((now - time) / 1250)
    const open = instant ? 1 : limit((now - intro) / 1550)
    const r =
      mode === 'shelf' ? 0 : mode === 'inspect' ? 1 : mode === 'returning' ? 1 - progress : progress
    const lift = ease(limit(r * 1.48)),
      pull = ease(r),
      dolly = ease(open)
    const center = shelf.position
    glow = T.MathUtils.damp(glow, hovered ? 1 : 0, 10, dt)
    values.reveal.value = instant ? 1 : ease(limit(open * 1.75))
    values.power.value = (1 + 0.065 * glow) * (1 - 0.83 * pull)
    lights.key.intensity = 1.85 + 0.25 * glow
    renderer.toneMappingExposure = 1.02 * values.reveal.value
    shadow.material.opacity = 1 - lift
    shelf.visible = pull < 0.995
    const base = exhibit.pivotHeight
    if (mode !== 'returning')
      focus = T.MathUtils.damp(focus, selected < 0 ? 0 : 1, 10, instant ? 2 : dt)
    pivot.position.copy(center).add(new T.Vector3(0, base + (1.48 - base) * lift, 1.61 * pull))
    if (mode === 'inspect') controls.tick(dt, instant)
    // Restore orientation before lowering a rotated shoe past the shelf edge.
    const turn = mode === 'returning' ? ease(limit((r - 0.32) / 0.68)) : pull
    pivot.quaternion.slerpQuaternions(start, controls.rotation, turn)
    pivot.position.addScaledVector(controls.shift, turn)

    // Leave space for captions on short screens and fit long vertical poses.
    const h = canvas.clientHeight
    const portrait = camera.aspect < 1
    const short = limit((690 - h) / 240)
    const tilt = Math.abs(new T.Vector3(1, 0, 0).applyQuaternion(pivot.quaternion).y)
    const viewHeight = 2 * 8.44 * Math.tan((camera.fov * Math.PI) / 360)
    const fit = lerp(1, Math.min(1, viewHeight * 0.177), tilt * tilt)
    const tight = limit((4.4 - viewHeight) / 0.9)
    const framing = 1 - focus * (0.09 * tight + 0.12 * short)
    camera.zoom = lerp(1, controls.zoom * fit * framing, turn)
    const rise = portrait ? 0.02 + 0.04 * short : 0.04 + 0.035 * short
    pivot.position.y += (rise * turn * focus * viewHeight) / camera.zoom
    camera.updateProjectionMatrix()
    const toward = lerp(0.68, 1.48, pull)
    const dist = 11 + 1.5 * (1 - dolly) - 0.95 * pull
    const pitch = 0.158 * (1 - pull)
    camera.position.set(0, toward + dist * Math.sin(pitch), dist * Math.cos(pitch)).add(center)
    camera.lookAt(center.x, toward + center.y, center.z)
    renderer.render(scene, camera)
    pins.update(mode === 'inspect')
    if (progress === 1 && mode === 'pulling') {
      canvas.style.cursor = 'grab'
      change('inspect')
    }
    if (progress === 1 && mode === 'returning') change('shelf')
    if (
      open < 1 ||
      (mode === 'inspect' && Math.abs(focus - Number(selected >= 0)) > 0.001) ||
      (progress < 1 && mode !== 'shelf' && mode !== 'inspect') ||
      Math.abs(glow - Number(hovered)) > 0.002
    )
      wake()
  }
  const ray = new T.Raycaster()
  function hit(e: PointerEvent) {
    ray.setFromCamera(
      new T.Vector2(
        (2 * e.clientX) / canvas.clientWidth - 1,
        1 - (2 * e.clientY) / canvas.clientHeight,
      ),
      camera,
    )
    return ray.intersectObject(pivot).length > 0
  }
  canvas.onpointermove = (e) => {
    if (mode !== 'shelf' || e.pointerType === 'touch') return
    const over = hit(e)
    if (hovered !== over) {
      hovered = over
      canvas.style.cursor = over ? 'pointer' : 'default'
      canvas.toggleAttribute('data-hover', over)
      wake()
    }
  }
  canvas.onpointerleave = () => {
    canvas.removeAttribute('data-hover')
    hovered = false
    wake()
  }
  canvas.onpointerup = (e) => {
    if (mode === 'shelf' && e.button === 0 && hit(e)) select()
  }
  window.addEventListener('resize', wake)
  wake()
  return { select, back, reset: () => detail(-1), detail }
}
