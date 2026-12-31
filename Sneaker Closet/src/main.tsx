import { Lighting } from './Lighting'
import {
  useCallback,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { createRoot } from 'react-dom/client'
import { carousel } from './carousel'
import { collection } from './collection'
import '@fontsource-variable/manrope'
import '@fontsource-variable/cormorant-garamond'
import '@fontsource-variable/cormorant-garamond/wght-italic.css'
import { Closet } from './Closet'
import { hold, moveInspection, zoomShelf, type End, type Flight } from './camera'
import { arrangementOf, arrangements, savedSlots, saveSlots } from './arrange'
import { useTouch } from './touch'
import { CarriedObjects } from './Objects'
import { Inspection } from './Inspection'
import './style.css'
import './closet.css'
import { useStudio, type Scene } from './studio'
import './studio.css'
import { addressOf, currentPlace, Desktop } from './Desktop'
import { Journal } from './Journal'
import { firstVisit, Welcome } from './Welcome'
import { currentCredential } from './credentials'
import { currentJersey, currentPage, profile, titles, type Page } from './profile'
import { Navigation, Portfolio, turnPage } from './Portfolio'
import './portfolio.css'
import './motion.css'

const paths = {
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  // Matching points let the corners fold in and out between these two.
  expand: 'M9 4L4 4L4 9M15 4L20 4L20 9M4 15L4 20L9 20M20 15L20 20L15 20',
  shrink: 'M9 4L9 9L4 9M15 4L15 9L20 9M4 15L9 15L9 20M20 15L15 15L15 20',
  inspect: 'M19 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM17 16l5 6M8 10h6m-3-3v6',
  back: 'M20 12H4m7 7-7-7 7-7',
}
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} style={{ d: `path('${paths[name]}')` } as CSSProperties} />
    </svg>
  )
}

function Header({
  back,
  home,
  page,
  pointed,
  wide,
}: {
  back?: () => void
  home: boolean
  page: Page | null
  pointed: string | null
  wide: boolean
}) {
  const [full, update] = useState(false)
  useEffect(() => {
    const sync = () => update(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  function toggle() {
    if (full) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }
  return (
    <header>
      {back ? (
        <button className="back" onClick={back}>
          <Icon name="back" />
          {page ? 'Back to room' : home ? 'Back to Man Cave' : 'Back to Closet'}
        </button>
      ) : (
        <a href="#about" className="brand" aria-label={profile.name + ' — About'}>
          {profile.name}
          <span>About</span>
        </a>
      )}
      {wide && <Navigation page={page} pointed={pointed} />}
      {document.fullscreenEnabled && (
        <button
          className="round"
          onClick={toggle}
          aria-label={full ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
          <Icon name={full ? 'shrink' : 'expand'} />
        </button>
      )}
    </header>
  )
}

// Three bars change length to picture the current order.
const bars = {
  Original: [1, 1, 1],
  Color: [0.4, 0.7, 1],
  Name: [1, 0.7, 0.4],
  Custom: [0.7, 1, 0.5],
}
function Arrange({ name, next, onClick }: { name: string; next: string; onClick: () => void }) {
  return (
    <button
      className="arrange"
      aria-label={`Shelf order: ${name}. Change to ${next}`}
      onClick={onClick}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
        {bars[name as keyof typeof bars].map((length, i) => (
          <path key={i} d={`M4 ${6 + i * 6}h16`} style={{ scale: `${length} 1` }} />
        ))}
      </svg>
      <span className="arrange-label">
        <span>
          {name === 'Custom' ? 'Your order' : name + (name === 'Original' ? ' order' : '')}
        </span>
      </span>
    </button>
  )
}

const number = (n: number) => String(n).padStart(2, '0')
function useMedia(text: string) {
  const [matches, update] = useState(() => matchMedia(text).matches)
  useEffect(() => {
    const query = matchMedia(text)
    const sync = () => update(query.matches)
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [text])
  return matches
}
function firstScene(): Scene {
  if (currentPage() || matchMedia('(prefers-reduced-motion: reduce)').matches) return 'studio'
  return firstVisit() ? 'intro' : 'studio'
}
function App() {
  const [scene, setScene] = useState<Scene>(firstScene)
  const [page, setPage] = useState(currentPage)
  const [greeted] = useState(() => !currentPage() && firstVisit())
  const [welcome, setWelcome] = useState(greeted)
  const [jersey, setJersey] = useState(currentJersey)
  // What the address asks the desktop for: a project or the profile.
  const [wanted, want] = useState(currentPlace)
  const [credential, setCredential] = useState(currentCredential)
  // The profile is on the monitor, beside the projects. Only the jerseys have a view of their own.
  const view = page === 'about' && !jersey ? 'projects' : page
  const [fromRoom, setFromRoom] = useState(false)
  const upright = useMedia('(orientation: portrait)')
  // Turning a phone moves the desktop to its other place, where it starts afresh.
  // The address knows what was open.
  const [turned, turn] = useState(upright)
  if (turned !== upright) {
    turn(upright)
    want(currentPlace())
  }
  const desktop = useMedia('(min-width: 960px) and (orientation: landscape)')
  // The photographed cabinet has three equal shelves, so shoes can trade places.
  const roomy = useMedia('(min-width: 960px) and (min-height: 540px) and (orientation: landscape)')
  const [slots, setSlots] = useState(savedSlots)
  useEffect(() => saveSlots(slots), [slots])
  const arrangement = arrangementOf(slots)
  const following = arrangements[(arrangement + 1) % arrangements.length]
  const wide = scene === 'studio' || scene === 'intro'
  const [pointed, setPointed] = useState<{ link: string; object: string } | null>(null)
  // Most moves of the pointer change nothing.
  const point = (next: typeof pointed) =>
    setPointed((now) => (now?.link === next?.link && now?.object === next?.object ? now : next))
  const origin = useRef<HTMLElement | null>(null)
  function exitPage() {
    history.replaceState(null, '', location.pathname + location.search)
    turnPage(null)
    setJersey(undefined)
    setCredential(undefined)
    setPage(null)
  }
  const home = scene === 'closet'
  // Any other way into the room also ends the welcome.
  if (welcome && (page || !wide)) setWelcome(false)
  const browsing = scene === 'browse'
  function skip() {
    setScene('studio')
  }
  function approach() {
    if (!wide && scene !== 'depart') return
    if (page) exitPage()
    setScene('approach')
  }
  function retreat() {
    if (home || scene === 'approach') setScene('depart')
  }
  function open(index: number, inspect = desktop) {
    if (!home && !wide) return
    if (inspect && availableRef.current[index]) {
      // Keep the hover lift while the shelf stops responding to the pointer.
      hold(root.current!, index)
      setFromRoom(wide)
      setFocus(true)
    } else if (wide) {
      approach()
      return
    }
    rail.current?.show(index)
    setCurrent(index)
    setScene('enter')
  }
  const flight = useRef<Flight | null>(null)
  function back() {
    // Turn a shoe around in the air instead of waiting for it to arrive.
    if (flight.current) {
      flight.current.turn('shelf')
      return
    }
    if (!browsing) return
    if (!focus) rail.current?.stop()
    setScene('leave')
  }
  const root = useRef<HTMLElement>(null)
  const rail = useRef<ReturnType<typeof carousel>>(null)
  const [current, setCurrent] = useState(0)
  const [focus, setFocus] = useState(false)
  const [inspectionReady, setInspectionReady] = useState(false)
  const [inspectPhotos, setInspectPhotos] = useState<boolean[]>([])
  const availableRef = useRef<boolean[]>([])
  useEffect(() => {
    let active = true
    const images = Array.from(root.current!.querySelectorAll<HTMLImageElement>('.inspection-photo'))
    Promise.all(
      images.map(async (image) => {
        try {
          await image.decode()
          return true
        } catch {
          return false
        }
      }),
    ).then((results) => {
      if (!active) return
      availableRef.current = results
      setInspectPhotos(results)
    })
    return () => {
      active = false
    }
  }, [])
  const [photos, setPhotos] = useState<Record<number, 'loaded' | 'failed'>>({})
  const shoe = collection[current]
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    const images = Array.from(
      root.current!.querySelectorAll<HTMLImageElement>(
        '.world :not(.extra) > .jersey img, .world img:not(.jersey img)',
      ),
    )
    let active = true
    Promise.allSettled(images.map((img) => img.decode())).then(() => {
      if (active) setMounted(true)
    })
    return () => {
      active = false
    }
  }, [])
  const ready = mounted && Object.keys(photos).length === collection.length
  // Pictures that the first view does not show wait until it is complete.
  const [rest, loadRest] = useState(!!page)
  if (!rest && (ready || page)) loadRest(true)
  const warming = ready && scene === 'studio' && !page
  // While a visitor looks at the room, prepare the journal behind the landscape.
  useEffect(() => {
    if (!warming) return
    const room = root.current!
    const timers = [
      setTimeout(() => room.setAttribute('data-warm', ''), 1200),
      setTimeout(() => room.removeAttribute('data-warm'), 1700),
    ]
    return () => {
      timers.forEach(clearTimeout)
      room.removeAttribute('data-warm')
    }
  }, [warming])
  useEffect(() => {
    function route() {
      const next = currentPage()
      turnPage(next)
      if (next) {
        rail.current?.stop()
        setFocus(false)
        setInspectionReady(false)
        setScene('studio')
      }
      setFromRoom(false)
      setJersey(currentJersey())
      want(currentPlace())
      setCredential(currentCredential())
      setPage(next)
    }
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])
  useLayoutEffect(() => {
    document.title =
      profile.name + ' · ' + (page ? titles[page] : wide ? 'Portfolio' : 'Sneaker Closet')
    if (!page && origin.current) {
      if (wide) {
        const source = origin.current.isConnected
          ? origin.current
          : root.current?.querySelector<HTMLElement>(
              origin.current.matches('.monitor-link') ? '.monitor-link' : '.brand',
            )
        source?.focus({ preventScroll: true })
      }
      origin.current = null
    }
  }, [page, wide])
  const carry = useStudio(
    root,
    fromRoom ? 'studio' : scene,
    scene !== 'intro' || ready,
    setScene,
    view,
    jersey?.id,
  )
  // Browsing the jerseys replaces the address, so Back still leaves the gallery.
  const showJersey = useCallback((id: string, pull = 0) => {
    history.replaceState(null, '', '#about/' + id)
    turnPage('about')
    // Closing returns to the frame now in view
    // or, for a jersey that is not in the room, to the first one that is.
    const frame = (name: string) => root.current!.querySelector<HTMLElement>(`.mount${name} .story`)
    origin.current = frame(`[data-jersey="${id}"]`) ?? frame('')
    carry(pull)
    setJersey(currentJersey())
  }, [])
  useLayoutEffect(() => {
    if (!desktop || page || scene !== 'studio') return
    const room = root.current!
    const architecture = room.querySelector<HTMLElement>('.architecture')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    function pan(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || reduced.matches) return
      const x = (event.clientX / room.clientWidth - 0.5) * 12
      const y = (event.clientY / room.clientHeight - 0.5) * 7
      architecture.style.perspectiveOrigin = `calc(50% + ${x}px) calc(50% + ${y}px)`
    }
    function reset() {
      architecture.style.removeProperty('perspective-origin')
    }
    room.addEventListener('pointermove', pan)
    room.addEventListener('pointerleave', reset)
    reduced.addEventListener('change', reset)
    return () => {
      reset()
      room.removeEventListener('pointermove', pan)
      room.removeEventListener('pointerleave', reset)
      reduced.removeEventListener('change', reset)
    }
  }, [desktop, page, scene])
  useTouch(root)
  const failed = photos[current] === 'failed'
  useLayoutEffect(() => {
    const controller = carousel(root.current!, setCurrent, (index) => {
      if (availableRef.current[index]) setFocus(true)
    })
    rail.current = controller
    return () => controller.destroy()
  }, [])
  const destination = useRef('')
  useLayoutEffect(() => {
    if (destination.current) {
      root.current?.querySelector<HTMLElement>(destination.current)?.focus({ preventScroll: true })
      destination.current = ''
    }
    const track = (move: Flight | undefined) => {
      flight.current = move ?? null
      return () => {
        move?.cancel()
        flight.current = null
      }
    }
    if (scene === 'browse' && focus) {
      if (inspectionReady) return
      return track(
        moveInspection(root.current!, current, false, (at) => {
          if (at === 'shelf') {
            destination.current = '.primary'
            setFocus(false)
            return
          }
          setInspectionReady(true)
          root.current?.querySelector<HTMLElement>('.back')?.focus({ preventScroll: true })
        }),
      )
    }
    if (scene !== 'enter' && scene !== 'leave') return
    // Either trip can be turned around, so act on where it actually ended.
    const done = (at: End) => {
      const returned = at === 'shelf'
      setScene(returned ? (fromRoom ? 'studio' : 'closet') : 'browse')
      if (focus && !returned) setInspectionReady(true)
      if (returned) {
        setFromRoom(false)
        setFocus(false)
        setInspectionReady(false)
      }
      destination.current = returned ? '.pedestal[data-index="' + current + '"]' : '.back'
    }
    const leaving = scene === 'leave'
    return track(
      focus
        ? moveInspection(root.current!, current, leaving, done, true)
        : zoomShelf(root.current!, current, leaving, done),
    )
  }, [scene, current, focus, inspectionReady, fromRoom])
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      if (page) exitPage()
      if (scene === 'intro') skip()
      else setWelcome(false)
      if (browsing || scene === 'enter') back()
      if (home || scene === 'approach') retreat()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [scene, focus, page, inspectionReady])
  // The section in the navbar follows what has the attention on the desktop.
  const follow = useCallback((id?: string) => {
    history.replaceState(null, '', addressOf(id))
    turnPage(currentPage())
    setPage(currentPage())
  }, [])
  const screen = (
    <Desktop
      active={view === 'projects'}
      quiet={ready && scene !== 'intro'}
      wanted={wanted}
      follow={follow}
    />
  )
  return (
    <main
      ref={root}
      className={ready ? 'ready' : ''}
      data-mode={focus ? 'focus' : 'shelf'}
      aria-label={profile.name + ' portfolio'}
      data-page={view || undefined}
      onClickCapture={(event) => {
        const source = (event.target as HTMLElement).closest<HTMLElement>('a[href^="#"]')
        if (!page && source) origin.current = source
        // An empty part of the room skips the entrance.
        const target = event.target as HTMLElement
        if (scene === 'intro' && !target.closest('a, button, .welcome')) skip()
        // Catch a returning shoe to bring it back out.
        if (flight.current?.heading() === 'shelf') {
          if (flight.current.contains(event.clientX, event.clientY)) flight.current.turn('out')
        } else if (scene === 'depart' && (event.target as HTMLElement).closest('.cabinet'))
          approach()
      }}
      // Pointing at a link lights its object, and the other way around.
      onPointerOver={(event) => {
        const link = (event.target as HTMLElement).closest?.('nav a, .object-link')
        const section = link?.getAttribute('href')!.slice(1).split('/')[0]
        point(
          section
            ? // The About link leads to the monitor, while the frames belong to About.
              {
                link: section,
                object: section === 'about' && link!.closest('nav') ? 'projects' : section,
              }
            : null,
        )
      }}
      onPointerLeave={() => point(null)}
      data-pointed={(wide && pointed?.object) || undefined}
      data-scene={scene}
      data-entrance={(greeted && ready && welcome) || undefined}
      data-jersey={jersey?.id}
    >
      <Lighting visible={!page && (scene === 'studio' || home)} />
      <Closet
        open={open}
        selectedJersey={jersey?.id}
        screen={!upright && screen}
        enabled={home || (desktop && wide && !page && ready)}
        photos={photos}
        rest={rest}
        slots={roomy ? slots : arrangements[0].slots}
        arrange={home && roomy ? setSlots : undefined}
        explore={ready && wide && !page ? approach : undefined}
      />
      {home && desktop && (
        <button className="browse-collection" onClick={() => open(current, false)}>
          Browse collection <Icon name="next" />
        </button>
      )}
      {home && roomy && (
        <Arrange
          name={arrangements[arrangement]?.name ?? 'Custom'}
          next={following.name}
          onClick={() => setSlots(following.slots)}
        />
      )}
      {greeted && (
        <div className="curtain" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} />
          ))}
        </div>
      )}
      {greeted && ready && (
        <Welcome
          open={welcome}
          close={(keyboard) => {
            setWelcome(false)
            if (keyboard)
              root.current!.querySelector<HTMLElement>('.story')?.focus({ preventScroll: true })
          }}
        />
      )}
      {scene === 'intro' && (
        <button className="skip" onClick={skip}>
          Skip intro <Icon name="next" />
        </button>
      )}
      <div className="showcase" inert={!browsing || focus}>
        <div className="room" aria-hidden="true">
          <div className="beam" />
          <div className="wall" />
          <div className="light" />
          <div className="shelf">
            <div className="stone" />
            <div className="lip" />
          </div>
        </div>
        <div className="track">
          {collection.map(({ name, colorway, photo, shadowOffset }, i) => (
            <div className="display" key={photo} aria-hidden={current !== i} data-index={i}>
              <div className="shadow" style={{ left: 50 + (shadowOffset ?? 0) + '%' }} />
              <img
                className="cutout"
                alt={name + ' in ' + colorway}
                src={photo}
                draggable={false}
                fetchPriority={
                  i === 0 ? 'high' : i === 1 || i === collection.length - 1 ? 'auto' : 'low'
                }
                data-state={photos[i]}
                onLoad={() => setPhotos((p) => ({ ...p, [i]: 'loaded' }))}
                onError={() => setPhotos((p) => ({ ...p, [i]: 'failed' }))}
              />
            </div>
          ))}
        </div>

        {!photos[current] && (
          <span role="status" className="loading">
            Lighting the exhibition
          </span>
        )}
        {failed && (
          <div className="error" role="alert">
            Photograph unavailable
          </div>
        )}
        {browsing && (
          <footer className="browse">
            <div className="caption" aria-live="polite" aria-atomic="true">
              <div className="eyebrow">
                Collection{' '}
                <span>
                  {number(current + 1)} <em>/</em> {number(collection.length)}
                </span>
              </div>
              <div className="identity" key={shoe.photo}>
                <h1>{shoe.name}</h1>
                <div className="palette">
                  <span aria-hidden="true">
                    {shoe.swatches.map((color) => (
                      <i key={color} style={{ backgroundColor: color }} />
                    ))}
                  </span>
                  {shoe.colorway}
                </div>
              </div>
            </div>
            {!focus && collection.length > 1 && (
              <div className="switcher" role="group" aria-label="Browse collection">
                <button
                  className="round"
                  aria-label="Previous sneaker"
                  onClick={() => rail.current?.step(-1)}
                >
                  <Icon name="previous" />
                </button>
                <div className="dots">
                  {collection.map(({ photo, name, colorway }, i) => (
                    <button
                      key={photo}
                      aria-label={name + ' ' + colorway}
                      aria-current={i === current ? 'true' : undefined}
                      onClick={() => rail.current?.jump(i)}
                    />
                  ))}
                </div>
                <button
                  className="round"
                  aria-label="Next sneaker"
                  onClick={() => rail.current?.step(1)}
                >
                  <Icon name="next" />
                </button>
              </div>
            )}
            <button
              className="primary"
              disabled={!failed && !inspectPhotos[current]}
              onClick={() => (failed ? location.reload() : rail.current?.toggleFocus())}
            >
              <Icon name="inspect" />
              {failed ? 'Try again' : 'Inspect sneaker'}
            </button>
          </footer>
        )}
      </div>
      <Inspection
        ready={rest}
        active={focus}
        interactive={browsing && inspectionReady}
        index={current}
        onStep={(direction) => {
          setCurrent((index) => {
            for (let step = 1; step < collection.length; step++) {
              const next = (index + direction * step + collection.length) % collection.length
              if (inspectPhotos[next]) return next
            }
            return index
          })
        }}
      />
      {desktop && <CarriedObjects page={view} ready={rest} />}
      {upright && <div className="flat-monitor">{screen}</div>}
      {!roomy && <div className="flat-landscape" aria-hidden="true" />}
      <Journal active={page === 'nature'} />
      {page === 'sports' && (
        <p className="sports-say" role="status">
          {profile.sports}
        </p>
      )}
      {page && view !== 'projects' && page !== 'nature' && page !== 'sports' && (
        <Portfolio
          // Both galleries stay in place while what they show changes.
          key={page + !!credential}
          page={page}
          frame={jersey}
          credential={credential}
          show={showJersey}
        />
      )}
      <Header
        home={home || scene === 'approach'}
        page={page}
        pointed={pointed && pointed.link}
        wide={wide}
        back={
          page
            ? exitPage
            : browsing || scene === 'enter'
              ? back
              : home || scene === 'approach'
                ? retreat
                : undefined
        }
      />
    </main>
  )
}
turnPage(currentPage())
createRoot(document.getElementById('root')!).render(<App />)
