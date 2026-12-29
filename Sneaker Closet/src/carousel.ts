const wrap = (n: number, count: number) => ((n % count) + count) % count
const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n))
const smooth = (n: number) => n * n * (3 - 2 * n)

export function carousel(
  root: HTMLElement,
  onChange: (index: number) => void,
  onInspect: (index: number) => void,
) {
  const track = root.querySelector<HTMLElement>('.track')!
  const slots = Array.from(track.querySelectorAll<HTMLElement>('.display'), (el) => ({
    el,
    img: el.querySelector('img')!,
  }))
  const count = slots.length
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

  let pointer = 0,
    parallax = 0
  function render() {
    const nearest = Math.round(position)
    const index = wrap(nearest, count)
    if (current !== index) {
      current = index
      onChange(index)
    }
    track.style.transform = `translate3d(${parallax * 6}px,0,0) perspective(1800px) rotateY(${-parallax * 0.85}deg)`
    // Map each display to its nearest copy in the loop. Wrap only out of sight.
    slots.forEach(({ el }, i) => {
      const distance = wrap(i - position + count / 2, count) - count / 2
      const d = Math.abs(distance)
      const visible = d < Math.min(1.4, count / 2)
      if (el.hidden !== !visible) el.hidden = !visible
      if (!visible) return
      const depth = smooth(Math.min(1, d))
      const scale = 1 - depth * (width <= height ? 0.62 : 0.56)
      const yaw = reduced.matches ? 0 : clamp(distance, 1) * -5
      const x = distance * stride
      const y = -depth * height * (width <= height ? 0.023 : 0.041)
      const fade = count === 2 ? 1 - depth : 1 - smooth(Math.min(1, Math.max(0, (d - 1) / 0.38)))
      el.style.opacity = String((1 - depth * 0.09) * fade)
      el.style.filter = 'brightness(' + (1 - depth * 0.586) + ')'
      el.style.zIndex = String(Math.round(100 * (1 - depth)))
      el.style.transform = `translate3d(${x}px,${y}px,0) perspective(1600px) rotateY(${yaw}deg) scale(${scale})`
    })
  }
  function resize() {
    width = root.clientWidth
    height = root.clientHeight
    const portrait = width <= height
    stride = width * (portrait ? (width <= 700 ? 0.566 : 0.525) : 0.462)
    for (const { el, img } of slots) {
      if (!img.naturalWidth) continue
      const aspect = img.naturalWidth / img.naturalHeight
      const w = Math.min(
        width * (portrait ? 0.738 : 0.5),
        height * 0.886,
        height * (portrait ? 0.345 : 0.431) * aspect,
      )
      el.style.width = w + 'px'
    }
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
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.064))
    if (!drag) {
      // Exact critically damped spring step, independent of refresh rate.
      const rate = 18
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

    parallax += (pointer - parallax) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 9))
    if (!raf && Math.abs(pointer - parallax) > 0.002) raf = requestAnimationFrame(tick)
    last = now
    render()
    const settled = !drag && position === target && velocity === 0
    track.toggleAttribute('data-settled', settled)
    if (queued && settled) {
      queued = false
      if (slots[current].img.naturalWidth) {
        onInspect(current)
      }
    }
  }
  const browsing = () => root.dataset.scene === 'browse' && root.dataset.mode !== 'focus' && !queued
  function go(next: number) {
    target = next
    track.removeAttribute('data-settled')
    wake()
  }
  function step(dir: number) {
    if (!browsing() || drag || count < 2) return
    go(target + dir)
  }
  function jump(i: number) {
    if (!browsing() || drag) return
    go(i + Math.round((position - i) / count) * count)
  }
  function toggleFocus() {
    if (browsing() && !drag) {
      queued = true
      wake()
    }
  }
  root.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse' && !drag && browsing() && !reduced.matches) {
        pointer = (e.clientX / width) * 2 - 1
        wake()
      }
    },
    { signal },
  )
  root.addEventListener(
    'pointerleave',
    () => {
      pointer = 0
      wake()
    },
    { signal },
  )
  // This surface handles taps and swipes via pointer events. Cancel native
  // touch gestures here so a fling cannot consume the next control tap.
  track.addEventListener(
    'touchstart',
    (event) => {
      if (event.cancelable) event.preventDefault()
    },
    { passive: false, signal },
  )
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
        hit: el ? Number(el.dataset.index) : null,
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
      if (goal === from && Math.abs(offset) > 0.18 && velocity * offset >= 0)
        goal += Math.sign(offset)
      if (Math.abs(offset) < 1.45) goal = from + clamp(goal - from, 1)
      if ((goal - position) * velocity < 0) velocity *= 0.25
      go(goal)
    } else if (hit !== null) {
      jump(hit)
      if (hit === current) toggleFocus()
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
        if (e.repeat && Math.abs(target - position) > 1.5) return
        step(e.key === 'ArrowLeft' ? -1 : 1)
      }
    },
    { signal },
  )

  for (const { img } of slots) img.addEventListener('load', resize, { signal })
  const observer = new ResizeObserver(resize)
  observer.observe(root)
  observer.observe(track)
  resize()
  wake()
  return {
    show(index: number) {
      position = target = index
      velocity = pointer = parallax = 0
      render()
      track.setAttribute('data-settled', '')
    },
    stop() {
      cancelAnimationFrame(raf)
      raf = 0
      queued = false
      drag = null
      track.classList.remove('dragging')
      velocity = 0
      position = target = Math.round(position)
      render()
    },
    step,
    jump,
    toggleFocus,
    destroy() {
      observer.disconnect()
      abort.abort()
      cancelAnimationFrame(raf)
    },
  }
}
