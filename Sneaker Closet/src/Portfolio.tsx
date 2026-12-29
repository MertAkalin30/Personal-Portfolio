import { useLayoutEffect, useRef } from 'react'
import { Reader } from './Resume'
import { Badges, CredentialGallery } from './Badge'
import { ContactMethods } from './Contact'
import { credentials, currentCredential, type Credential } from './credentials'
import { Roster, Wall, type Show } from './Roster'
import {
  currentJersey,
  jerseys,
  navigation,
  profile,
  titles,
  type Jersey,
  type Page,
} from './profile'

// Sections sit side by side in navigation order. Moving to a later one slides
// left, to an earlier one slides right. The room is not part of that row.
let place: number | null = null
let direction = 0
export function turnPage(page: Page | null) {
  const jersey = page ? currentJersey() : undefined
  const credential = page ? currentCredential() : undefined
  const next = page
    ? Object.keys(titles).indexOf(page) +
      (jersey ? (jerseys.indexOf(jersey) + 1) / 10 : 0) +
      (credential ? (credentials.indexOf(credential) + 1) / 100 : 0)
    : null
  direction = next === null || place === null ? 0 : Math.sign(next - place)
  place = next
}

// The marker rests on the open section and follows whatever is pointed at,
// either a link here or the matching object in the room.
export function Navigation({ page, pointed }: { page: Page | null; pointed: string | null }) {
  const nav = useRef<HTMLElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  const target = pointed ?? page
  useLayoutEffect(() => {
    const bar = marker.current!
    function place() {
      const link = target && nav.current!.querySelector<HTMLElement>(`[href="#${target}"]`)
      const shown = bar.hasAttribute('data-shown')
      bar.toggleAttribute('data-shown', !!link)
      if (!link) return
      // Grow in place on first use. Slide only between two links.
      if (!shown) bar.style.transition = 'opacity 0.2s, scale 0.25s'
      bar.style.transform = `translateX(${link.offsetLeft}px) scaleX(${link.offsetWidth / 100})`
      if (!shown) {
        bar.getBoundingClientRect()
        bar.style.removeProperty('transition')
      }
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(nav.current!)
    return () => observer.disconnect()
  }, [target])
  return (
    <nav aria-label="Portfolio" ref={nav}>
      {navigation.map((key) => (
        <a key={key} href={'#' + key} aria-current={page === key ? 'page' : undefined}>
          {titles[key]}
        </a>
      ))}
      <span className="nav-marker" ref={marker} aria-hidden="true" />
    </nav>
  )
}

function Content({ page }: { page: Page }) {
  switch (page) {
    case 'my-story':
      return (
        <>
          <p>{profile.story}</p>
          <a href="#projects">Explore projects</a>
        </>
      )
    case 'resume':
      return (
        <>
          <Reader />
          <a href="#contact">Contact</a>
          <Badges />
        </>
      )
    case 'contact':
      return (
        <>
          <p>{profile.contact}</p>
          <ContactMethods />
        </>
      )
  }
}

export function Portfolio({
  page,
  frame,
  credential,
  show,
}: {
  page: Page
  frame?: Jersey
  credential?: Credential
  show: Show
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const section = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true })
    const panel = section.current!
    panel.style.setProperty('--from-x', direction * 64 + 'px')
    if (direction) panel.style.animationDelay = '0.06s'
    // Slide a copy of the old section out while the next one slides in.
    return () => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const { opacity, transform } = getComputedStyle(panel)
      const ghost = panel.cloneNode(true) as HTMLElement
      ghost.querySelector('#page-title')?.removeAttribute('id')
      ghost.removeAttribute('aria-labelledby')
      ghost.classList.add('leaving')
      ghost.inert = true
      panel.parentElement!.querySelector('.portfolio.leaving')?.remove()
      panel.after(ghost)
      ghost.scrollTop = panel.scrollTop
      ghost
        .animate(
          [
            { opacity, transform },
            {
              opacity: 0,
              transform: direction ? `translateX(${direction * -56}px)` : 'translateY(10px)',
            },
          ],
          { duration: 260, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'forwards' },
        )
        .finished.finally(() => ghost.remove())
    }
  }, [])
  if (frame)
    return (
      <>
        <Wall id={frame.id} show={show} />
        <section className="portfolio roster" aria-labelledby="page-title" ref={section}>
          <Roster id={frame.id} show={show} heading={heading} />
        </section>
      </>
    )
  if (credential)
    return (
      <section className="portfolio credential-panel" aria-labelledby="page-title" ref={section}>
        <CredentialGallery credential={credential} heading={heading} />
      </section>
    )
  return (
    <section className="portfolio" aria-labelledby="page-title" ref={section}>
      <div className="copy">
        <div className="kicker">{profile.name}</div>
        <h1 ref={heading} tabIndex={-1} id="page-title">
          {titles[page]}
        </h1>
        <Content page={page} />
      </div>
    </section>
  )
}
