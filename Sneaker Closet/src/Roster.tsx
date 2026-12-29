import {
  useEffect,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from 'react'
import { jerseyLabel, jerseys, type Jersey } from './profile'
import './roster.css'

// The same picture hangs in the frame and in the thumbnail.
export function JerseyPicture({
  jersey,
  alt,
  ready = true,
}: {
  jersey: Jersey
  alt: string
  ready?: boolean
}) {
  return (
    <img
      src={ready ? (jersey.photo ?? '/studio/jerseys.webp') : undefined}
      className={jersey.photo ? 'own-photo' : undefined}
      alt={alt}
      draggable={false}
      style={{ left: jersey.photo ? 0 : (jersey.sheet ?? 0) * -88 + '%' }}
      onError={(e) => (e.currentTarget.hidden = true)}
    />
  )
}

// Moves to another jersey. A drag also hands over how far it pulled the wall.
export type Show = (id: string, pull?: number) => void

const place = (id: string) => jerseys.findIndex((jersey) => jersey.id === id)

// The wall itself is the slider: dragging pulls the room sideways, and letting
// go sends the camera on to the next frame or back to this one.
export function Wall({ id, show }: { id: string; show: Show }) {
  const grip = useRef<{
    pointer: number
    x: number
    time: number
    from: number
    zoom: number
    pull: number
    moved: boolean
  } | null>(null)
  const world = () => document.querySelector<HTMLElement>('.world')!
  const frame = (name: string) =>
    document.querySelector<HTMLElement>(`.mount[data-jersey="${name}"]`)!
  useEffect(
    () => () => {
      world().style.removeProperty('translate')
    },
    [],
  )

  function down(event: PointerEvent<HTMLDivElement>) {
    if (grip.current || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    // Catch the wall where it is, even while it is still settling.
    const room = world()
    const from = parseFloat(getComputedStyle(room).translate) || 0
    room.getAnimations().forEach((animation) => animation.cancel())
    room.style.translate = from + 'px'
    const mount = frame(id)
    grip.current = {
      pointer: event.pointerId,
      x: event.clientX,
      time: event.timeStamp,
      from,
      // The frame hangs close to the camera, so the room moves less than the hand.
      zoom: mount.getBoundingClientRect().width / mount.offsetWidth || 1,
      pull: from,
      moved: false,
    }
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const held = grip.current
    if (held?.pointer !== event.pointerId) return
    const dx = event.clientX - held.x
    if (!held.moved && Math.abs(dx) < 5) return
    held.moved = true
    // There is no frame past either end, so the wall resists.
    const edge = !jerseys[place(id) - Math.sign(dx)]
    held.pull = held.from + (dx * (edge ? 0.2 : 1)) / held.zoom
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      world().style.translate = held.pull + 'px'
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    const held = grip.current
    if (held?.pointer !== event.pointerId) return
    grip.current = null
    const room = world()
    room.style.removeProperty('translate')
    const dx = event.clientX - held.x
    const quick = event.timeStamp - held.time < 250
    let next: string | undefined
    if (event.type === 'pointerup') {
      if (!held.moved) {
        // A press on a neighboring frame goes there.
        next = jerseys.find((jersey) => {
          const box = frame(jersey.id).getBoundingClientRect()
          return (
            event.clientX >= box.left &&
            event.clientX <= box.right &&
            event.clientY >= box.top &&
            event.clientY <= box.bottom
          )
        })?.id
      } else if (Math.abs(dx) > (quick ? 28 : 70)) next = jerseys[place(id) - Math.sign(dx)]?.id
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (next && next !== id) show(next, still ? 0 : held.pull)
    else if (held.pull && !still)
      room.animate([{ translate: held.pull + 'px' }, { translate: '0px' }], {
        duration: 420,
        easing: 'cubic-bezier(.22,.72,.18,1)',
      })
  }
  return (
    <div
      className="roster-wall"
      aria-hidden="true"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    />
  )
}

export function Roster({
  id,
  show,
  heading,
}: {
  id: string
  show: Show
  heading: RefObject<HTMLHeadingElement | null>
}) {
  const index = place(id)
  const player = jerseys[index]
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
      if (!step) return
      event.preventDefault()
      const next = jerseys[index + step]
      if (next) show(next.id)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [index, show])

  // Keep the current thumbnail in the middle of the strip.
  const strip = useRef<HTMLDivElement>(null)
  const shown = useRef(false)
  useLayoutEffect(() => {
    const row = strip.current!
    const center = (behavior: ScrollBehavior) => {
      const thumb = row.children[index] as HTMLElement
      row.scrollTo({ left: thumb.offsetLeft + (thumb.offsetWidth - row.clientWidth) / 2, behavior })
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    center(shown.current && !still ? 'smooth' : 'instant')
    shown.current = true
    const resize = () => center('instant')
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [index])

  const arrow = (step: number, label: string, path: string) => (
    <button
      className="round"
      aria-label={label}
      // Stays focusable at the end of the wall, so keyboard focus is not lost.
      aria-disabled={!jerseys[index + step]}
      onClick={() => jerseys[index + step] && show(jerseys[index + step].id)}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d={path} />
      </svg>
    </button>
  )
  return (
    <div
      className="roster-panel"
      style={{ '--accent': player.accents[0], '--accent-deep': player.accents[1] } as CSSProperties}
    >
      <h1 ref={heading} tabIndex={-1} id="page-title">
        My Jersey Collection
      </h1>
      <p className="unseen" role="status">
        {player.name}, number {player.number}
        {player.edition && ', ' + player.edition}. {player.note}
      </p>
      {/* Every name keeps its place in the row, so each change slides the way
          the camera moves and can turn around part way. */}
      <div className="roster-names" aria-hidden="true">
        {jerseys.map(({ id: key, name, number, team, edition }, i) => (
          <div
            className="roster-name"
            key={key}
            data-active={i === index}
            style={{ '--side': Math.sign(i - index) } as CSSProperties}
          >
            <strong>{name}</strong>
            <span>
              <b>No. {number}</b>
              {team}
              {edition && ' · ' + edition}
            </span>
          </div>
        ))}
      </div>
      <div className="roster-notes" aria-hidden="true">
        {jerseys.map(({ id: key, note }, i) => (
          <p
            key={key}
            data-active={i === index}
            style={{ '--side': Math.sign(i - index) } as CSSProperties}
          >
            {note}
          </p>
        ))}
      </div>
      <div
        className="roster-controls"
        role="group"
        aria-label="Choose a jersey"
        style={{ '--index': index } as CSSProperties}
      >
        {arrow(-1, 'Previous jersey', 'm15 5-7 7 7 7')}
        <div className="roster-thumbs" ref={strip}>
          {jerseys.map((item, i) => (
            <button
              key={item.id}
              aria-label={jerseyLabel(item)}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => i !== index && show(item.id)}
            >
              <span>
                <JerseyPicture jersey={item} alt="" />
              </span>
            </button>
          ))}
          <i aria-hidden="true" />
        </div>
        {arrow(1, 'Next jersey', 'm9 5 7 7-7 7')}
      </div>
    </div>
  )
}
