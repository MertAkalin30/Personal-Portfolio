import { memo, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { ContactCard, Wallpaper } from './Contact'
import { Paper, paperShape, Print } from './Resume'
import type { Page } from './profile'
import './objects.css'

type Point = { x: number; y: number }
const smooth = (from: number, to: number, n: number) => {
  const t = Math.max(0, Math.min(1, (n - from) / (to - from)))
  return t * t * t * (t * (6 * t - 15) + 10)
}

// The matrix that maps a width x height box onto four projected corners,
// listed clockwise from the top left.
function project(width: number, height: number, [a, b, c, d]: Point[]) {
  const x1 = b.x - c.x
  const x2 = d.x - c.x
  const x3 = a.x - b.x + c.x - d.x
  const y1 = b.y - c.y
  const y2 = d.y - c.y
  const y3 = a.y - b.y + c.y - d.y
  const area = x1 * y2 - x2 * y1
  const g = (x3 * y2 - x2 * y3) / area
  const h = (x1 * y3 - x3 * y1) / area
  return `matrix3d(${[
    (b.x - a.x + g * b.x) / width,
    (b.y - a.y + g * b.y) / width,
    0,
    g / width,
    (d.x - a.x + h * d.x) / height,
    (d.y - a.y + h * d.y) / height,
    0,
    h / height,
    0,
    0,
    1,
    0,
    a.x,
    a.y,
    0,
    1,
  ].join(',')})`
}

function Corners() {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <span className="corner-point" key={i} />
      ))}
    </>
  )
}

// In the room the phone only shows its notification. In hand it opens into a
// contact card with working actions.
function Handset({ card = false }: { card?: boolean }) {
  return (
    <div className="handset">
      <div className="screen">
        <Wallpaper />
        <div className="notice" aria-hidden={card}>
          <strong>Let’s connect</strong>
        </div>
        {card && <ContactCard />}
      </div>
    </div>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="beacon" aria-hidden="true" />
      <span className="label">{children}</span>
    </>
  )
}

export function Board({ inert }: { inert: boolean }) {
  return (
    <a inert={inert} className="object-link board" href="#resume" aria-label="Résumé">
      <div className="cork" />
      <div className="paper" data-anchor="resume" style={paperShape}>
        <Print />
        <Corners />
      </div>
      <div className="pin" />
      <Label>Résumé</Label>
    </a>
  )
}

export function Dock({ inert }: { inert: boolean }) {
  return (
    <a inert={inert} className="object-link dock" href="#contact" aria-label="Contact">
      <div className="stand" />
      <div className="phone" data-anchor="contact">
        <Handset />
        <Corners />
      </div>
      <Label>Contact</Label>
    </a>
  )
}

const flightTime = 780

// The enlarged object. Every frame blends the live corners of its place in the
// room with its place in front of the viewer. It can turn around at any moment
// and still land exactly, even while the camera is moving.
function Carried({
  open,
  name,
  shape,
  children,
}: {
  open: boolean
  name: string
  shape?: CSSProperties
  children: ReactNode
}) {
  const element = useRef<HTMLDivElement>(null)
  const state = useRef<{ progress: number; pace: number } | null>(null)
  useLayoutEffect(() => {
    const carried = element.current!
    const room = carried.closest('main')!
    // A page taller than the view scrolls in one, and flies off from where it is.
    const view = carried.closest<HTMLElement>('.reading')
    const anchor = room.querySelector<HTMLElement>(`[data-anchor="${name}"]`)!
    const points = anchor.querySelectorAll('.corner-point')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    // A direct link starts with the object already in front.
    const motion = (state.current ??= { progress: open ? 1 : 0, pace: 0 })
    const goal = open ? 1 : 0
    let frame = 0
    let last = performance.now()

    function draw() {
      const t = motion.progress
      const away = t > 0
      carried.style.visibility = away ? 'visible' : 'hidden'
      anchor.style.visibility = away ? 'hidden' : ''
      anchor.parentElement!.toggleAttribute('data-taken', away)
      carried.style.setProperty('--away', String(smooth(0, 0.7, t)))
      carried.toggleAttribute('data-open', open)
      view?.toggleAttribute('data-settled', open && t === 1)
      if (view && !away) view.scrollTop = 0
      if (!away || t === 1) {
        carried.style.transform = 'none'
        return
      }
      const { offsetLeft: left, offsetWidth: width, offsetHeight: height } = carried
      const top = carried.offsetTop - (view?.scrollTop ?? 0)
      const travel = smooth(0.1, 1, t)
      const swing = smooth(0, 0.35, t) * (1 - smooth(0.35, 1, t))
      const target = [
        { x: 0, y: 0 },
        { x: width, y: 0 },
        { x: width, y: height },
        { x: 0, y: height },
      ]
      const source = Array.from(points, (point) => {
        const box = point.getBoundingClientRect()
        return { x: box.left - left, y: box.top - top }
      })
      const size = Math.hypot(source[1].x - source[0].x, source[1].y - source[0].y)
      const corners = target.map((end, i) => ({
        x: source[i].x + (end.x - source[i].x) * travel,
        y: source[i].y + (end.y - source[i].y) * travel,
      }))
      const middle = {
        x: corners.reduce((sum, { x }) => sum + x, 0) / 4,
        y: corners.reduce((sum, { y }) => sum + y, 0) / 4,
      }
      // Come off the pin or stand first: toward the viewer, slightly turned.
      const near = 1 + 0.2 * swing
      const angle = -0.07 * swing
      const posed = corners.map(({ x, y }, i) => {
        const side = i === 1 || i === 2 ? 1 : -1
        const dx = (x - middle.x) * near * (1 - 0.06 * swing)
        const dy = (y - middle.y) * near * (1 + side * 0.09 * swing)
        return {
          x: middle.x + dx * Math.cos(angle) - dy * Math.sin(angle),
          y: middle.y + dx * Math.sin(angle) + dy * Math.cos(angle) - size * 0.3 * swing,
        }
      })
      carried.style.transform = project(width, height, posed)
    }
    function tick(now: number) {
      const dt = Math.max(0, Math.min(now - last, 64))
      last = now
      const direction = open ? 1 : -1
      motion.pace = Math.max(-1, Math.min(1, motion.pace + (direction * dt) / 70))
      motion.progress = Math.max(0, Math.min(1, motion.progress + (dt * motion.pace) / flightTime))
      if (reduced.matches || !points[0].getClientRects().length) motion.progress = goal
      if (motion.progress === goal) motion.pace = 0
      draw()
      if (motion.progress !== goal) frame = requestAnimationFrame(tick)
    }
    draw()
    if (motion.progress !== goal) frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
    }
  }, [open, name])
  useLayoutEffect(
    () => () => {
      // Leaving the desktop layout puts the object back at once.
      const anchor = document.querySelector<HTMLElement>(`[data-anchor="${name}"]`)
      anchor?.style.removeProperty('visibility')
      anchor?.parentElement?.removeAttribute('data-taken')
    },
    [name],
  )
  return (
    <div className={'carried carried-' + name} ref={element} style={shape}>
      <div className="carried-shadow" />
      {children}
    </div>
  )
}

export const CarriedObjects = memo(function CarriedObjects({
  page,
  ready,
}: {
  page: Page | null
  ready: boolean
}) {
  return (
    <>
      <div
        className="reading"
        role="region"
        aria-label="Résumé"
        tabIndex={page === 'resume' ? 0 : -1}
        inert={page !== 'resume'}
      >
        <Carried open={page === 'resume'} name="resume" shape={paperShape}>
          <Paper ready={ready} />
        </Carried>
      </div>
      <Carried open={page === 'contact'} name="contact">
        <Handset card />
      </Carried>
    </>
  )
})
