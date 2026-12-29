import { shelfWidth } from './collection'
import type { Photograph, Feature } from './photographs'
export type Mode = 'shelf' | 'pulling' | 'inspect' | 'returning'
type Point = { x: number; y: number }
const limit = (x: number, max: number) => Math.max(-max, Math.min(max, x))
const ease = (t: number) => t * t * t * (10 + t * (6 * t - 15))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const neutral = () => ({ x: 0, y: 0, zoom: 1 })

export function photoMotion(
  root: HTMLElement,
  views: Photograph[],
  setMode: (m: Mode) => void,
  setView: (i: number) => void,
  setPin: (p: Feature | null) => void,
) {
  const frame = root.querySelector<HTMLElement>('.stage')!
  const slides = Array.from(root.querySelectorAll<HTMLElement>('.slide'))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const abort = new AbortController()
  const { signal } = abort
  const pointers = new Map<number, Point>()
  let mode: Mode = 'shelf',
    view = 0,
    pin: Feature | null = null
  let w = 0,
    h = 0,
    baseWidth = 0,
    baseHeight = 0,
    centerY = 0
  let target = neutral(),
    current = neutral()
  let start = performance.now(),
    last = start,
    raf = 0
  let leaving = -1
  let clearFade = 0
  let origin: Point | null = null
  const sizes = views.map(() => ({ w: 0, h: 0 }))
  function wake() {
    if (!raf) raf = requestAnimationFrame(draw)
  }
  function resize() {
    w = root.clientWidth
    h = root.clientHeight
    const compact = w < 720 || w < h
    baseWidth = shelfWidth(views[0], w, h)
    baseHeight = (baseWidth * views[0].height) / views[0].width
    centerY = frame.offsetTop + frame.clientHeight / 2
    views.forEach((item, i) => {
      const ratio = item.width / item.height
      const scale = Math.min(w * (compact ? 0.92 : 0.78), frame.clientHeight * 0.89 * ratio)
      sizes[i] = { w: scale, h: scale / ratio }
    })
    if (pin && mode === 'inspect') target = pinPose(pin)
    constrain()
    wake()
  }
  function constrain() {
    const size = sizes[view]
    target.x = limit(target.x, (size.w * (target.zoom - 1)) / 2)
    target.y = limit(target.y, (size.h * (target.zoom - 1)) / 2)
  }
  function change(next: Mode) {
    mode = next
    setMode(next)
    start = performance.now()
    wake()
  }
  function draw(now: number) {
    raf = 0
    const dt = Math.min(64, Math.max(1, now - last))
    last = now
    const alpha = reduced.matches ? 1 : 1 - Math.exp(-dt / (pointers.size ? 22 : 85))
    const duration = mode === 'returning' ? 1100 : 1050
    const t = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - start) / duration))
    const progress = mode === 'shelf' ? 0 : mode === 'inspect' ? 1 : mode === 'pulling' ? t : 1 - t
    const pull = ease(progress)
    const lift = ease(Math.min(1, progress * 1.38))
    current.zoom = mix(current.zoom, target.zoom, alpha)
    current.x = mix(current.x, target.x, alpha)
    current.y = mix(current.y, target.y, alpha)
    const restingY = h * (w <= h ? (w <= 700 ? 0.574 : 0.58) : 0.647) - baseHeight / 2
    const cy = mix(restingY, centerY, lift) - Math.sin(progress * Math.PI) ** 2 * h * 0.042
    const x = w / 2
    root.style.setProperty('--pull', String(pull))
    root.style.setProperty('--lift', String(lift))
    // Lay out at final pixel size so zoom reveals the original photograph.
    // Keep the previous pose while its opacity falls, even after a pinch.
    const snap = (n: number) => Math.round(n * devicePixelRatio) / devicePixelRatio
    const top = frame.offsetTop
    for (const [i, slide] of slides.entries()) {
      if (i === leaving) continue
      const scale = i === 0 ? mix(baseWidth / sizes[0].w, 1, pull) : 1
      const pose = i === view ? current : neutral()
      const width = snap(sizes[i].w * scale * pose.zoom)
      const height = snap(sizes[i].h * scale * pose.zoom)
      slide.style.width = width + 'px'
      slide.style.height = height + 'px'
      slide.style.transform =
        'translate(' +
        snap(x + pose.x - width / 2) +
        'px,' +
        snap(cy + pose.y - top - height / 2) +
        'px)'
    }
    frame.dataset.zoom = current.zoom.toFixed(2)
    frame.classList.toggle('magnified', current.zoom > 1.01)
    if (t === 1 && mode === 'pulling') change('inspect')
    else if (t === 1 && mode === 'returning') change('shelf')
    const diff =
      Math.abs(target.x - current.x) +
      Math.abs(target.y - current.y) +
      100 * Math.abs(target.zoom - current.zoom)
    if (diff > 0.05 || mode === 'pulling' || mode === 'returning') wake()
  }
  function select() {
    if (mode !== 'shelf') return
    change('pulling')
  }
  function clearPin() {
    pin = null
    setPin(null)
  }
  function reset() {
    if (mode !== 'inspect') return
    clearPin()
    target = neutral()
    wake()
  }
  function switchTo(i: number) {
    if (mode !== 'inspect' || slides[i].dataset.failed) return
    pointers.clear()
    frame.classList.remove('dragging')
    reset()
    if (i === view) return
    clearTimeout(clearFade)
    leaving = view
    frame.classList.add('fading')
    clearFade = window.setTimeout(
      () => {
        leaving = -1
        frame.classList.remove('fading')
        wake()
      },
      reduced.matches ? 0 : 450,
    )
    view = i
    setView(i)
    current = neutral()
    wake()
  }
  function step(dir: number) {
    for (let n = 1; n <= views.length; n++) {
      const i = (view + dir * n + views.length) % views.length
      if (!slides[i].dataset.failed) {
        switchTo(i)
        return
      }
    }
  }
  function back() {
    if (mode !== 'inspect') return
    pointers.clear()
    if (view !== 0) switchTo(0)
    reset()
    change('returning')
  }
  function pinPose(feature: Feature) {
    const anchor = views[view].pins.find((p) => p[0] === feature)
    if (!anchor) return neutral()
    const size = sizes[view]
    return {
      zoom: 1.62,
      x: (0.5 - anchor[1] / 100) * size.w * 1.62,
      y: (0.5 - anchor[2] / 100) * size.h * 1.62,
    }
  }
  function focus(feature: Feature) {
    if (mode !== 'inspect') return
    if (feature === pin) {
      reset()
      return
    }
    pin = feature
    setPin(pin)
    target = pinPose(feature)
    constrain()
    wake()
  }
  function zoomBy(factor: number, x = w / 2, y = centerY) {
    if (mode !== 'inspect') return
    const z = Math.min(4, Math.max(1, target.zoom * factor))
    const k = z / target.zoom
    target.x = (target.x - (x - w / 2)) * k + (x - w / 2)
    target.y = (target.y - (y - centerY)) * k + (y - centerY)
    target.zoom = z
    constrain()
    wake()
  }
  const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY })
  function gesture() {
    const [a, b] = [...pointers.values()]
    return b
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)) }
      : { ...a, d: 1 }
  }
  frame.addEventListener(
    'pointerdown',
    (e) => {
      if (mode !== 'inspect' || e.button !== 0 || (e.target as Element).closest('button')) return
      frame.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, point(e))
      origin = pointers.size === 1 && target.zoom === 1 ? point(e) : null
      frame.classList.add('dragging')
    },
    { signal },
  )
  frame.addEventListener(
    'pointermove',
    (e) => {
      if (!pointers.has(e.pointerId)) return
      const before = gesture()
      pointers.set(e.pointerId, point(e))
      const after = gesture()
      if (pointers.size === 2) zoomBy(after.d / before.d, before.x, before.y)
      target.x += after.x - before.x
      target.y += after.y - before.y
      constrain()
      wake()
    },
    { signal },
  )
  const end = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    if (pointers.size === 0) {
      frame.classList.remove('dragging')
      if (
        origin &&
        e.type === 'pointerup' &&
        Math.abs(origin.x - e.clientX) > 55 &&
        Math.abs(origin.y - e.clientY) < 45
      )
        step(origin.x > e.clientX ? 1 : -1)
      origin = null
    }
  }
  frame.addEventListener('pointerup', end, { signal })
  frame.addEventListener('pointercancel', end, { signal })
  frame.addEventListener('lostpointercapture', end, { signal })
  frame.addEventListener(
    'wheel',
    (e) => {
      if (mode !== 'inspect') return
      e.preventDefault()
      zoomBy(
        Math.exp(-limit(e.deltaY * (e.deltaMode ? 16 : 1), 300) * 0.0016),
        e.clientX,
        e.clientY,
      )
    },
    { passive: false, signal },
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (mode !== 'inspect' || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') {
        if (pin) reset()
        else back()
      }
      if (e.key === 'r') reset()
      if (e.key === '+' || e.key === '=') zoomBy(1.25)
      if (e.key === '-') zoomBy(0.8)
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    },
    { signal },
  )
  const observer = new ResizeObserver(resize)
  observer.observe(root)
  observer.observe(frame)
  resize()
  cancelAnimationFrame(raf)
  draw(performance.now())
  select()
  return {
    switchTo,
    back,
    reset,
    zoomBy,
    focus,
    destroy() {
      clearTimeout(clearFade)
      observer.disconnect()
      abort.abort()
      cancelAnimationFrame(raf)
    },
  }
}
