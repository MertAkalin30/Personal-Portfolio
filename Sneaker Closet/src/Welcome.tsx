import { useEffect, useLayoutEffect, useRef } from 'react'
import { profile } from './profile'
import './welcome.css'

const key = 'room-entered'
// How long the message stays, in milliseconds. It waits while someone points at it.
const stay = 10000

// The entrance belongs to the first look at the room. A direct link to a section
// goes straight there.
export function firstVisit() {
  try {
    return !sessionStorage.getItem(key)
  } catch {
    return true
  }
}

// A message above the phone that leaves by itself. Without the desk, on small
// screens, it stands on its own.
export function Welcome({ open, close }: { open: boolean; close: (keyboard: boolean) => void }) {
  const bubble = useRef<HTMLElement>(null)
  useEffect(() => {
    try {
      sessionStorage.setItem(key, 'yes')
    } catch {}
  }, [])
  useLayoutEffect(() => {
    if (!open) return
    const element = bubble.current!
    const room = element.closest('main')!
    const phone = room.querySelector('.phone')
    let before = 0
    let shown = 0
    let frame = 0
    // Stay with the phone while the camera and the pointer move the room.
    function follow(now: number) {
      if (before && room.hasAttribute('data-ringing') && !element.matches(':hover, :focus-within'))
        shown += Math.min(now - before, 200)
      before = now
      if (shown > stay) return close(false)
      if (phone) {
        const { left, top, width } = phone.getBoundingClientRect()
        element.style.setProperty('--phone-x', left + width / 2 - element.offsetLeft + 'px')
        element.style.setProperty('--phone-y', top + 'px')
      }
      frame = requestAnimationFrame(follow)
    }
    follow(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [open])
  return (
    <section
      className="welcome"
      ref={bubble}
      data-open={open}
      inert={!open}
      aria-label={'Message from ' + profile.name}
    >
      <button aria-label="Dismiss message" onClick={(event) => close(event.detail === 0)}>
        <svg aria-hidden="true" viewBox="0 0 12 12">
          <path d="m2.500 2.500 7 7M9.500 2.500l-7 7" />
        </svg>
      </button>
      <p>{profile.welcome}</p>
    </section>
  )
}
