import { shelfWidth, type Display } from './collection'
import { photoURL } from './photographs'

const wrap = (n: number, count: number) => ((n % count) + count) % count
const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n))
const smooth = (n: number) => n * n * (3 - 2 * n)

export function carousel(
  root: HTMLElement,
  items: Display[],
  onChange: (index: number) => void,
  onInspect: () => void,
) {
  const track = root.querySelector<HTMLElement>('.track')!
  const beam = root.querySelector<HTMLElement>('.beam')!
  const slots = Array.from(track.querySelectorAll<HTMLElement>('.display'), (el) => ({
    el,
    img: el.querySelector('img')!,
    index: -1,
  }))
  const count = items.length
  const abort = new AbortController()
  const { signal } = abort
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let width = 0,
    height = 0,
    stride = 0
  // Position and velocity are measured in shelf intervals and intervals/second.
  let position = 0,
    target = 0,
    velocity = 0,
    current = -1
  let last = 0,
    raf = 0,
    queued = false
  let drag: {
    id: number
    x: number
    y: number
    start: number
    time: number
    offset: number
    moved: boolean
    hit: number | null
  } | null = null

  function render() {
    const nearest = Math.round(position)
    const index = wrap(nearest, count)
    if (current !== index) {
      current = index
      onChange(index)
    }
    // Move the pool of light with the outgoing shoe and ease it onto the next.
    const shift = reduced.matches ? 0 : -Math.sin(2 * Math.PI * position) * stride * 0.18
    beam.style.transform = 'translate3d(' + shift + 'px,0,0)'
    const radius = (slots.length - 1) / 2
    for (let n = nearest - radius; n <= nearest + radius; n++) {
      const slot = slots[wrap(n, slots.length)]
      const { el, img } = slot
      const i = wrap(n, count)
      const { photo } = items[i]
      if (slot.index !== i) {
        slot.index = i
        img.fetchPriority = n === nearest ? 'high' : 'auto'
        img.alt = photo.alt
        img.dataset.file = photo.file
        const url = photoURL(photo)
        if (img.getAttribute('src') !== url) {
          img.removeAttribute('data-error')
          img.src = url
        }
        const size = shelfWidth(photo, width, height)
        el.style.setProperty('--shoe-width', size + 'px')
        el.style.setProperty('--shoe-height', (size * photo.height) / photo.width + 'px')
      }
      if (el.dataset.position !== String(n)) el.dataset.position = String(n)
      el.toggleAttribute('data-center', n === nearest)
      const distance = n - position
      const d = Math.abs(distance)
      const depth = smooth(Math.min(1, d))
      const scale = 1 - depth * 0.51
      const yaw = reduced.matches ? 0 : clamp(distance, 1) * -6
      const x = distance * stride
      const y = -depth * height * (width <= height ? 0.082 : 0.069)
      // A two-item loop has the same neighbour on both sides. Reveal it
      // only in the direction of travel, never twice at rest.
      const fade =
        count === 2
          ? 1 - smooth(Math.min(1, d))
          : 1 - smooth(Math.min(1, Math.max(0, (d - 1) / 0.42)))
      el.style.opacity = String(fade)
      el.style.filter = 'brightness(' + (1 - depth * 0.55) + ')'
      el.style.zIndex = String(Math.round(100 * (1 - depth)))
      el.style.transform = `translate3d(${x}px,${y}px,0) perspective(1500px) rotateY(${yaw}deg) scale(${scale})`
      el.style.pointerEvents = fade < 0.2 ? 'none' : ''
    }
  }

  function resize() {
    width = root.clientWidth
    height = root.clientHeight
    stride = width * (width <= height ? (width <= 700 ? 0.581 : 0.54) : 0.504)
    slots.forEach((slot) => {
      slot.index = -1
    })
    render()
  }

  function wake() {
    if (!raf) {
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
  }
  function tick(now: number) {
    raf = 0
    if (!drag) {
      // Exact critically damped spring step, independent of refresh rate.
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.064))
      const rate = 15
      const decay = Math.exp(-rate * dt)
      const delta = position - target
      const impulse = velocity + rate * delta
      position = target + (delta + impulse * dt) * decay
      velocity = (velocity - rate * impulse * dt) * decay
      if (reduced.matches || (Math.abs(target - position) < 0.0006 && Math.abs(velocity) < 0.02)) {
        position = target
        velocity = 0
      } else raf = requestAnimationFrame(tick)
    }
    last = now
    render()
    const settled = !drag && position === target && velocity === 0
    track.toggleAttribute('data-settled', settled)
    if (queued && settled) {
      queued = false
      const img = slots[wrap(target, slots.length)].img
      if (img.complete && img.naturalWidth) onInspect()
    }
  }
  const browsing = () =>
    root.classList.contains('ready') && root.dataset.mode === 'shelf' && !queued
  function go(next: number) {
    target = next
    track.removeAttribute('data-settled')
    wake()
  }
  function step(dir: number) {
    if (!browsing() || drag || count < 2) return
    if (Math.abs(target + dir - position) <= 3) go(target + dir)
  }
  function inspect() {
    if (!browsing() || drag) return
    queued = true
    wake()
  }

  track.addEventListener(
    'pointerdown',
    (e) => {
      if (!browsing() || drag || !e.isPrimary || e.button !== 0) return
      const el = (e.target as Element).closest<HTMLElement>('.cutout')?.parentElement
      track.setPointerCapture(e.pointerId)
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        start: position,
        time: e.timeStamp,
        offset: 0,
        moved: false,
        hit: el ? Number(el.dataset.position) : null,
      }
      velocity = 0
    },
    { signal },
  )
  track.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = drag.x - e.clientX
      if (!drag.moved && Math.hypot(dx, drag.y - e.clientY) < 6) return
      drag.moved = true
      if (count < 2) return
      track.classList.add('dragging')
      const displacement = dx / stride
      const dt = Math.max(8, e.timeStamp - drag.time)
      const speed = ((displacement - drag.offset) * 1000) / dt
      velocity += (clamp(speed, 6) - velocity) * (1 - Math.exp(-dt / 36))
      drag.time = e.timeStamp
      drag.offset = displacement
      position = drag.start + displacement
      wake()
    },
    { signal },
  )
  function release(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    const { moved, hit, offset, start, time } = drag
    drag = null
    track.classList.remove('dragging')
    if (e.type !== 'pointerup') {
      velocity = 0
      go(Math.round(position))
    } else if (moved) {
      velocity *= Math.exp(-Math.max(0, e.timeStamp - time - 30) / 50)
      let goal = Math.round(position + clamp(velocity * 0.14, 0.55))
      const from = Math.round(start)
      if (goal === from && Math.abs(offset) > 0.21 && velocity * offset >= 0)
        goal += Math.sign(offset)
      if (Math.abs(offset) < 1.1) goal = from + clamp(goal - from, 1)
      if ((goal - position) * velocity < 0) velocity *= 0.25
      go(goal)
    } else if (hit !== null) {
      go(hit)
      if (hit === Math.round(position)) inspect()
    } else wake()
  }
  track.addEventListener('pointerup', release, { signal })
  track.addEventListener('pointercancel', release, { signal })
  track.addEventListener('lostpointercapture', release, { signal })
  window.addEventListener(
    'keydown',
    (e) => {
      if (!browsing() || e.altKey || e.metaKey || e.ctrlKey) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        step(e.key === 'ArrowLeft' ? -1 : 1)
      }
    },
    { signal },
  )
  const observer = new ResizeObserver(resize)
  observer.observe(root)
  resize()
  wake()
  return {
    step,
    inspect,
    destroy() {
      observer.disconnect()
      abort.abort()
      cancelAnimationFrame(raf)
    },
  }
}
