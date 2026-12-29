import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { journal, type Entry } from './destinations'
import { titles } from './profile'
import { Aurora, Contours, Peaks, Stamp } from './Sketch'
import './journal.css'

const smooth = (n: number) => n * n * (3 - 2 * n)
const turnTime = 900
const { entries } = journal
// The cover, the title page, then a page for each entry. Turning a leaf shows
// the back of it on the left and the front of the next one on the right, so the
// first two entries face each other.
const last = Math.ceil(entries.length / 2) + 1
const words = journal.title.split(' ')
const spreadOf = (i: number) => Math.floor(i / 2) + 2

const Plate = ({ src }: { src: string }) => <img src={src} alt="" draggable={false} />

function Place({ index, drawn }: { index: number; drawn: boolean }) {
  const entry: Entry | undefined = entries[index]
  if (!entry) return <div className="page" />
  return (
    <div className="page">
      <h2 tabIndex={-1}>{entry.place}</h2>
      {entry.detail && <p className="journal-detail">{entry.detail}</p>}
      {entry.plate && drawn && (
        <div className="plate">
          {entry.aurora && <Aurora />}
          <Plate src={entry.plate} />
        </div>
      )}
      {entry.stamp && <Stamp {...entry.stamp} turn={index % 2 ? 7 : -9} />}
      <span className="folio">{index + 2}</span>
    </div>
  )
}

function Arrow({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d={d} />
    </svg>
  )
}

export const Journal = memo(function Journal({ active }: { active: boolean }) {
  const book = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  // How many leaves lie on the left. None means the journal is closed.
  const [spread, setSpread] = useState(0)
  // Narrow screens show one page of the spread at a time.
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 700px)').matches)
  const [half, setHalf] = useState<'left' | 'right'>('left')
  const open = active && spread > 0
  // The engravings load on the first visit, not together with the room.
  const [drawn, draw] = useState(active)
  if (active && !drawn) draw(true)
  const turned = active ? spread : 0

  useEffect(() => {
    const query = matchMedia('(max-width: 700px)')
    const sync = () => setNarrow(query.matches)
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  const more = spread < last || (narrow && half === 'left')
  const less = spread > 1 || (narrow && half === 'right')
  function go(to: number, side: 'left' | 'right' = 'left') {
    setSpread(to)
    setHalf(side)
  }
  function next() {
    if (!more) return
    if (narrow && half === 'left') setHalf('right')
    else go(spread + 1)
  }
  function previous() {
    if (!less) return
    if (narrow && half === 'right') setHalf('left')
    else go(spread - 1, 'right')
  }
  const close = () => setSpread(0)

  useLayoutEffect(() => {
    if (active) title.current!.focus({ preventScroll: true })
    else setSpread(0)
  }, [active])
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open && !wasOpen.current)
      book
        .current!.querySelector<HTMLElement>('[data-leaf]:not([inert]) .face:not([inert]) h2')
        ?.focus({ preventScroll: true })
    if (!open && wasOpen.current && active) opener.current!.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open, active])

  const keys = useRef({ next, previous, close })
  keys.current = { next, previous, close }
  useEffect(() => {
    if (!open) return
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.key === 'Escape') {
        // Close the journal first. The next Escape leaves the landscape.
        event.stopImmediatePropagation()
        keys.current.close()
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault()
        if (event.key === 'ArrowRight') keys.current.next()
        else keys.current.previous()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [open])

  // Every leaf has its own progress and speed, so any turn can change its mind
  // part way. The cover also carries the journal between its corner and the
  // middle of the view.
  const motion = useRef({
    leaves: Array.from({ length: last + 1 }, () => ({ at: 0, pace: 0 })),
    pan: 0,
    wake: () => {},
  })
  const goal = useRef({ turned, pan: 0 })
  goal.current = { turned, pan: narrow && turned ? (half === 'left' ? 1 : -1) : 0 }
  useLayoutEffect(() => {
    const element = book.current!
    const leaves = Array.from(element.querySelectorAll<HTMLElement>('[data-leaf]'))
    const state = motion.current
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let before = 0
    let rest = { x: 0, y: 0, scale: 1 }
    function measure() {
      const { offsetWidth: width, offsetHeight: height, offsetLeft: x, offsetTop: y } = element
      const room = element.offsetParent as HTMLElement
      const size = Math.max(130, Math.min(room.clientHeight * 0.25, 280))
      const margin = Math.max(18, room.clientWidth * 0.036)
      rest = {
        scale: size / height,
        x: room.clientWidth - margin - x - width,
        y: room.clientHeight - margin - y - height,
      }
      draw()
    }
    function draw() {
      const away = 1 - smooth(state.leaves[0].at)
      const lift = Math.sin(Math.PI * away)
      const scale = 1 + (rest.scale - 1) * away
      const pan = (state.pan * element.offsetWidth) / 4
      element.style.transform = `translate(${rest.x * away + pan * (1 - away)}px, ${
        rest.y * away - lift * 26
      }px) scale(${scale}) rotate(${away * 3}deg)`
      element.style.setProperty('--opened', String(1 - away))
      leaves.forEach((leaf, i) => {
        const at = smooth(state.leaves[i].at)
        const bend = Math.sin(Math.PI * at)
        // Leaves rest on the pile they lie on. Paper flexes, the cover does not.
        const height = 1 + (i * at + (last - i) * (1 - at)) * 0.7
        leaf.style.transform = `translateZ(${height}px) rotateY(${-180 * at}deg) skewY(${
          i ? -3.2 * bend : 0
        }deg)`
        leaf.style.setProperty('--bend', bend.toFixed(3))
      })
    }
    function tick(now: number) {
      const passed = before ? Math.min(now - before, 64) : 16
      before = now
      let busy = false
      const target = goal.current
      state.leaves.forEach((leaf, i) => {
        const end = i < target.turned ? 1 : 0
        // Each leaf follows the one before it, or the one after it on the way back.
        const ahead = end ? state.leaves[i - 1] : state.leaves[i + 1]
        const clear = !ahead || (end ? ahead.at > 0.34 : ahead.at < 0.72)
        const wanted = leaf.at === end || !clear ? 0 : end ? 1 : -1
        leaf.pace += Math.max(-passed / 90, Math.min(passed / 90, wanted - leaf.pace))
        leaf.at = Math.max(0, Math.min(1, leaf.at + (leaf.pace * passed) / turnTime))
        if (reduced.matches) leaf.at = end
        if (leaf.at === end) leaf.pace = 0
        else busy = true
      })
      const gap = target.pan - state.pan
      state.pan =
        reduced.matches || Math.abs(gap) < 0.002
          ? target.pan
          : state.pan + gap * (1 - Math.exp(-passed / 130))
      if (state.pan !== target.pan) busy = true
      draw()
      frame = busy ? requestAnimationFrame(tick) : 0
    }
    state.wake = () => {
      if (frame) return
      before = 0
      frame = requestAnimationFrame(tick)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element.offsetParent!)
    observer.observe(element)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])
  useLayoutEffect(() => motion.current.wake(), [turned, half, narrow])

  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)
  function lift(event: PointerEvent) {
    const start = swipe.current
    if (start?.id !== event.pointerId) return
    swipe.current = null
    const dx = event.clientX - start.x
    if (!open || Math.abs(dx) < 40 || Math.abs(dx) < 1.5 * Math.abs(event.clientY - start.y)) return
    if (dx < 0) next()
    else previous()
  }

  // Only the two pages facing the reader respond.
  const leaf = (i: number, front: ReactNode, back: ReactNode) => (
    <div
      className={i ? 'leaf' : 'leaf cover'}
      data-leaf={i}
      key={i}
      inert={!open || (i !== spread && i !== spread - 1)}
    >
      <div className="face recto" inert={i !== spread}>
        {front}
      </div>
      <div className="face verso" inert={i !== spread - 1}>
        {back}
      </div>
    </div>
  )
  const facing = entries.slice(Math.max(0, spread * 2 - 4), Math.max(0, spread * 2 - 2))
  return (
    <section
      className="journal"
      aria-labelledby={active ? 'page-title' : undefined}
      inert={!active}
      data-open={open || undefined}
      data-turned={turned || undefined}
    >
      <h1 className="unseen" ref={title} tabIndex={-1} id={active ? 'page-title' : undefined}>
        {titles.nature}
      </h1>
      {open && <div className="journal-away" onClick={close} />}
      <div
        className="book"
        ref={book}
        onPointerDown={(event) => {
          if (event.pointerType === 'touch')
            swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
        }}
        onPointerUp={lift}
        onPointerCancel={() => (swipe.current = null)}
      >
        <div className="book-shadow" />
        <div className="binding">
          <div className="pile" />
          <div className="ribbon-tail" />
        </div>
        {leaf(
          0,
          <div className="emboss">
            <Peaks />
            <strong>{journal.owner}</strong>
            <span>Travel Journal</span>
          </div>,
          <div className="endpaper">
            <Contours />
            {drawn && journal.frontispiece.map((src) => <Plate key={src} src={src} />)}
          </div>,
        )}
        {leaf(
          1,
          <div className="page title-page">
            <div className="journal-label">{journal.owner}</div>
            <h2 tabIndex={-1}>
              {words.slice(0, -1).join(' ')} <strong>{words.at(-1)}</strong>
            </h2>
            <ol>
              {entries.map(({ id, place, detail, vignette }, i) => (
                <li key={id}>
                  <button onClick={() => go(spreadOf(i), i % 2 ? 'right' : 'left')}>
                    <span className="vignette">
                      {vignette && drawn && <Plate src={vignette} />}
                    </span>
                    <span className="entry">
                      <b>{place}</b>
                      {detail && <small>{detail}</small>}
                    </span>
                    <span className="entry-page">{i + 2}</span>
                  </button>
                </li>
              ))}
            </ol>
            <span className="folio">1</span>
          </div>,
          <Place index={0} drawn={drawn} />,
        )}
        {Array.from({ length: last - 1 }, (_, i) =>
          leaf(
            i + 2,
            <>
              <Place index={i * 2 + 1} drawn={drawn} />
              {i === 0 && <div className="ribbon" />}
            </>,
            <Place index={i * 2 + 2} drawn={drawn} />,
          ),
        )}
        <button
          className="journal-open"
          ref={opener}
          inert={open}
          aria-label="Open travel journal"
          onClick={() => go(1, 'right')}
        />
      </div>
      <div className="journal-controls" inert={!open}>
        <button
          className="round"
          aria-label="Previous page"
          aria-disabled={!less}
          onClick={previous}
        >
          <Arrow d="m15 5-7 7 7 7" />
        </button>
        <button className="journal-close" onClick={close}>
          Close journal
        </button>
        <button className="round" aria-label="Next page" aria-disabled={!more} onClick={next}>
          <Arrow d="m9 5 7 7-7 7" />
        </button>
      </div>
      <p className="unseen" role="status">
        {open && (facing.map(({ place }) => place).join(', ') || journal.title)}
      </p>
    </section>
  )
})
