import { useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import { collection } from './collection'
import './inspection.css'

export function Inspection({
  ready,
  active,
  interactive,
  index,
  onStep,
}: {
  ready: boolean
  active: boolean
  interactive: boolean
  index: number
  onStep: (direction: number) => void
}) {
  const stage = useRef<HTMLDivElement>(null)
  const previous = useRef(index)
  const gesture = useRef<{ id: number; x: number; time: number } | null>(null)
  const sneaker = collection[index]
  useLayoutEffect(() => {
    const from = previous.current
    previous.current = index
    if (!interactive) {
      // A return can interrupt an arrow navigation or a drag.
      const surface = stage.current!
      gesture.current = null
      surface.classList.remove('is-dragging')
      surface.style.removeProperty('--drag-x')
      surface.querySelectorAll('.inspection-slide').forEach((slide) => {
        slide.getAnimations().forEach((animation) => animation.cancel())
      })
      return
    }
    if (!active || from === index || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const direction =
      (index - from + collection.length) % collection.length <= collection.length / 2 ? 1 : -1
    const incoming = stage.current!.querySelector<HTMLImageElement>('[data-active="true"] img')!
    const distance = Math.max(
      0,
      Math.min(stage.current!.clientWidth * 0.09, (innerWidth - incoming.clientWidth) / 2 - 4),
    )
    const slides = stage.current!.querySelectorAll<HTMLElement>('.inspection-slide')
    slides.forEach((slide, i) => {
      // Sample any interrupted animation before targeting the latest selection.
      const running = slide.getAnimations()
      const style = getComputedStyle(slide)
      const opacity = running.length ? Number(style.opacity) : Number(i === from)
      const transform = running.length ? style.transform : 'none'
      running.forEach((animation) => animation.cancel())
      if (!opacity && i !== index) return
      slide.animate(
        [
          { transform: opacity ? transform : `translateX(${direction * distance}px)`, opacity },
          {
            transform: i === index ? 'none' : `translateX(${-direction * distance}px)`,
            opacity: Number(i === index),
          },
        ],
        { duration: 430, easing: 'cubic-bezier(.22,.72,.18,1)' },
      )
    })
  }, [active, index, interactive])

  useEffect(() => {
    if (!interactive) return
    const surface = stage.current!
    function onTouchStart(event: TouchEvent) {
      if (event.cancelable) event.preventDefault()
    }
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      onStep(event.key === 'ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown', onKey)
    surface.addEventListener('touchstart', onTouchStart, { passive: false })
    return () => {
      window.removeEventListener('keydown', onKey)
      surface.removeEventListener('touchstart', onTouchStart)
    }
  }, [interactive, onStep])

  function down(event: PointerEvent<HTMLDivElement>) {
    if (!interactive || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { id: event.pointerId, x: event.clientX, time: event.timeStamp }
    event.currentTarget.classList.add('is-dragging')
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    if (
      gesture.current?.id !== event.pointerId ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const offset = event.clientX - gesture.current.x
    const photo = event.currentTarget.querySelector<HTMLImageElement>('[data-active="true"] img')!
    const limit = Math.max(0, Math.min(90, (innerWidth - photo.clientWidth) / 2 - 4))
    event.currentTarget.style.setProperty(
      '--drag-x',
      `${Math.max(-limit, Math.min(limit, offset * 0.45))}px`,
    )
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current
    if (start?.id !== event.pointerId) return
    gesture.current = null
    event.currentTarget.classList.remove('is-dragging')
    event.currentTarget.style.removeProperty('--drag-x')
    if (event.type !== 'pointerup') return
    const dx = event.clientX - start.x
    const threshold = event.timeStamp - start.time < 200 ? 28 : 48
    if (Math.abs(dx) > threshold) onStep(dx < 0 ? 1 : -1)
  }

  return (
    <section className="exhibit" aria-label="Inspect sneaker" inert={!interactive}>
      <div className="inspection-set">
        <img
          className="alcove"
          src={ready ? '/studio/exhibition.webp' : undefined}
          alt=""
          draggable={false}
        />
      </div>
      <div
        className="inspection-stage"
        ref={stage}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        <div className="inspection-photos">
          <div className="inspection-shadow" aria-hidden="true" />
          {collection.map((item, i) => (
            <div
              className="inspection-slide"
              key={item.photo}
              data-index={i}
              data-active={i === index}
              aria-hidden={i !== index}
            >
              <img
                className="inspection-photo"
                style={{ '--pitch': (item.inspection.pitch ?? 0) + 'deg' } as CSSProperties}
                src={item.photo}
                alt={item.name + ' in ' + item.colorway}
                draggable={false}
                fetchPriority="low"
              />
            </div>
          ))}
        </div>
      </div>
      <div className="inspection-caption">
        <button className="round" aria-label="Previous sneaker" onClick={() => onStep(-1)}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </button>
        <div className="inspection-identity" aria-live="polite" aria-atomic="true">
          <div className="edition">Collection / {String(index + 1).padStart(2, '0')}</div>
          <div className="inspection-index">
            {String(index + 1).padStart(2, '0')} <span>/</span>{' '}
            {String(collection.length).padStart(2, '0')}
          </div>
          <h1>{sneaker.name}</h1>
          <p>{sneaker.colorway}</p>
        </div>
        <div className="browse-hint" aria-hidden="true">
          <svg viewBox="0 0 48 28">
            <path d="M4 11C9 0 35 0 44 11m-7-1 7 1-2-6M44 17C39 28 13 28 4 17m7 1-7-1 2 6" />
          </svg>
          Drag to browse
        </div>
        <button className="round" aria-label="Next sneaker" onClick={() => onStep(1)}>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="m9 5 7 7-7 7" />
          </svg>
        </button>
      </div>
    </section>
  )
}
