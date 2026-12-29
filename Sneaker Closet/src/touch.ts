import { useEffect, type RefObject } from 'react'

const magnetic = '.round, .bulb, .browse-collection, .arrange, .back, .skip, .primary'
const small = '.swatches button, .power'
const tilting = '.mount, .monitor, .landscape'
const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n))

type Body = {
  x: number
  y: number
  vx: number
  vy: number
  tx: number
  ty: number
  rate: number
  names: [string, string]
  unit: string
}

// One pointer listener and one frame loop give the room its physical response:
// controls lean toward the cursor and frames tilt under it.
// It writes custom properties only, so each stylesheet decides how to use them.
export function useTouch(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const room = root.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const bodies = new Map<HTMLElement, Body>()
    let pointer: { x: number; y: number; over: Element | null } | null = null
    let moved = false
    let frame = 0
    let last = 0

    function aim(
      element: HTMLElement,
      tx: number,
      ty: number,
      rate: number,
      names: [string, string],
      unit = '',
    ) {
      const body = bodies.get(element)
      if (body) Object.assign(body, { tx, ty })
      else if (tx || ty)
        bodies.set(element, { x: 0, y: 0, vx: 0, vy: 0, tx, ty, rate, names, unit })
    }

    function sense() {
      for (const body of bodies.values()) body.tx = body.ty = 0
      if (!pointer) return
      const { x, y, over } = pointer
      room.querySelectorAll<HTMLElement>(magnetic + ',' + small).forEach((element) => {
        const compact = element.matches(small)
        const box = element.getBoundingClientRect()
        const reach = compact ? 8 : 30
        // Measure from the resting place, not from the already attracted one.
        const body = bodies.get(element)
        const dx = x - (box.left + box.width / 2 - (body?.x ?? 0))
        const dy = y - (box.top + box.height / 2 - (body?.y ?? 0))
        const gap = Math.hypot(
          Math.max(0, Math.abs(dx) - box.width / 2),
          Math.max(0, Math.abs(dy) - box.height / 2),
        )
        if (!box.width || gap >= reach || element.closest('[inert]')) return
        const pull = (1 - gap / reach) * (compact ? 0.16 : 0.2)
        const limit = compact ? 3 : 6
        aim(
          element,
          clamp(dx * pull, limit),
          clamp(dy * pull, limit),
          compact ? 24 : 17,
          ['--mx', '--my'],
          'px',
        )
      })

      const object = over?.closest<HTMLElement>(tilting)
      if (object && !room.dataset.page && !object.closest('[inert]')) {
        const box = object.getBoundingClientRect()
        aim(
          object,
          clamp(((x - box.left) / box.width) * 2 - 1, 1),
          clamp(((y - box.top) / box.height) * 2 - 1, 1),
          11,
          ['--tilt-x', '--tilt-y'],
        )
      }
    }

    function tick(now: number) {
      frame = 0
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.064))
      last = now
      if (moved) {
        moved = false
        sense()
      }
      let busy = false
      for (const [element, body] of bodies) {
        // The same exact critically damped spring step as the carousel.
        const decay = Math.exp(-body.rate * dt)
        const step = (position: number, velocity: number, target: number) => {
          const delta = position - target
          const impulse = velocity + body.rate * delta
          return [
            target + (delta + impulse * dt) * decay,
            (velocity - body.rate * impulse * dt) * decay,
          ]
        }
        ;[body.x, body.vx] = step(body.x, body.vx, body.tx)
        ;[body.y, body.vy] = step(body.y, body.vy, body.ty)
        const epsilon = body.unit ? 0.05 : 0.002
        const settled =
          Math.abs(body.x - body.tx) + Math.abs(body.y - body.ty) < epsilon &&
          Math.abs(body.vx) + Math.abs(body.vy) < epsilon * 20
        if (settled) {
          body.x = body.tx
          body.y = body.ty
          body.vx = body.vy = 0
        } else busy = true
        if ((settled && !body.x && !body.y) || !element.isConnected) {
          body.names.forEach((name) => element.style.removeProperty(name))
          bodies.delete(element)
        } else {
          element.style.setProperty(body.names[0], body.x.toFixed(3) + body.unit)
          element.style.setProperty(body.names[1], body.y.toFixed(3) + body.unit)
        }
      }
      if (busy) frame = requestAnimationFrame(tick)
    }
    function wake() {
      moved = true
      if (!frame) {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }
    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || reduced.matches) return
      pointer = { x: event.clientX, y: event.clientY, over: event.target as Element }
      wake()
    }
    function leave() {
      if (!pointer) return
      pointer = null
      wake()
    }
    room.addEventListener('pointermove', move)
    room.addEventListener('pointerleave', leave)
    reduced.addEventListener('change', leave)
    return () => {
      cancelAnimationFrame(frame)
      room.removeEventListener('pointermove', move)
      room.removeEventListener('pointerleave', leave)
      reduced.removeEventListener('change', leave)
    }
  }, [root])
}
