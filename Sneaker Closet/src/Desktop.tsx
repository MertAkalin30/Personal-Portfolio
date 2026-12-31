import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import { currentJersey, currentPage, profile, titles } from './profile'
import { currentProject, projects, type Project } from './projects'
import { Browser, type BrowserState } from './Browser'
import { atWebsites, gallery, websites } from './websites'
import './desktop.css'
import './websites.css'

type Box = { x: number; y: number; w: number; h: number }

// The profile beside the showcase. It is always there, and About leads to it.
const me = 'about'
export const addressOf = (id?: string) =>
  id === me ? '#about' : '#projects' + (id ? '/' + id : '')
// A new object for every visit, so that the same address can ask again.
export const currentPlace = () => {
  if (atWebsites()) return { id: gallery, sites: true }
  return { id: currentPage() === 'about' && !currentJersey() ? me : currentProject()?.id }
}
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))
const smallest = { w: 380, h: 280 }

// The space for the showcase and the icons: below the header of the site, above
// the taskbar and left of the profile. The sizes match those in desktop.css.
function space() {
  const { innerWidth: view, innerHeight: height } = window
  const edge = Math.max(22, view * 0.018)
  const width = compact() ? view : view - clamp(view * 0.3, 320, 480) - 2 * edge
  const top = clamp(height * 0.09, 56, 110)
  return { width, top, bottom: height - (height < 510 ? 44 : 56), edge }
}
// Phones have no room to move a window about, so there it always fills the space.
const compact = () => innerWidth < 760 || innerHeight < 510

// Level with the profile and beside the icons, if that leaves enough room.
function home(): Box {
  const { width, top, bottom, edge } = space()
  const icons = edge + 112 + 18
  const x = width - icons < 560 ? edge : icons
  const w = Math.min(1180, width - x)
  // A 16:10 preview with the title bar, the captions and the details, which
  // take more lines in a narrow window.
  const h = Math.min(w * 0.6 + (w < 600 ? 460 : 280), bottom - top - 36)
  return {
    x: Math.round(x + (width - x - w) / 2),
    y: Math.round(top + 18),
    w: Math.round(w),
    h: Math.round(h),
  }
}
// Keep enough of the title bar in reach to drag the window back, and the profile
// in sight.
function keep(box: Box): Box {
  const { width, top, bottom } = space()
  const w = clamp(box.w, smallest.w, width)
  const h = clamp(box.h, smallest.h, bottom - top)
  return { w, h, x: clamp(box.x, 140 - w, width - w), y: clamp(box.y, top, bottom - 44) }
}

// Follows the pointer from the press to its release, in pixels of the desktop.
function follow(
  event: PointerEvent<HTMLElement>,
  move: (dx: number, dy: number) => void,
  end?: () => void,
) {
  if (!event.isPrimary || event.button !== 0) return
  const handle = event.currentTarget
  const { pointerId, clientX, clientY } = event
  const screen = handle.closest<HTMLElement>('.desktop')!
  const scale = screen.getBoundingClientRect().width / screen.offsetWidth || 1
  handle.setPointerCapture(pointerId)
  const moved = (e: globalThis.PointerEvent) =>
    e.pointerId === pointerId && move((e.clientX - clientX) / scale, (e.clientY - clientY) / scale)
  const ended = (e: globalThis.PointerEvent) => {
    if (e.pointerId !== pointerId) return
    handle.removeEventListener('pointermove', moved)
    handle.removeEventListener('lostpointercapture', ended)
    end?.()
  }
  handle.addEventListener('pointermove', moved)
  handle.addEventListener('lostpointercapture', ended)
}

function Clock() {
  const [now, tick] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 10000)
    return () => clearInterval(timer)
  }, [])
  return (
    <time className="desk-clock" dateTime={now.toISOString()}>
      <span>{now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
      <span>
        {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
      </span>
    </time>
  )
}

function Glyph({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12">
      <path d={d} />
    </svg>
  )
}

// The pictures of the sites that cross-fade on their widget.
const shots = websites.flatMap((site) => (site.thumbnail ? [site.thumbnail] : []))

// The profile, as widgets on the desktop.
function Profile({ current }: { current: boolean }) {
  const [skill, setSkill] = useState(0)
  const [football, setFootball] = useState(false)
  return (
    <section
      className="desk-profile"
      aria-labelledby="desk-name"
      tabIndex={-1}
      data-current={current || undefined}
    >
      <div className="widgets">
        <div className="widget who">
          <p className="studies">{profile.studies}</p>
          <h2 id="desk-name">{profile.fullName}</h2>
          <p>{profile.lede}</p>
          <p>{profile.about}</p>
        </div>
        <button
          className="widget sport"
          data-football={football || undefined}
          onClick={() => setFootball(!football)}
        >
          {football ? (
            <img src="/projects/fantasy-football.webp" alt="" draggable={false} />
          ) : (
            <img className="logo" src="/studio/warriors.svg" alt="" draggable={false} />
          )}
          <span>{football ? 'Fantasy football' : 'I love watching the Warriors'}</span>
          <small>Tap for {football ? 'basketball' : 'football'}</small>
        </button>
        <a className="widget outdoors" href="#nature">
          <img src="/studio/alps.webp" alt="" draggable={false} />
          <span>Nature walks</span>
          <small>Open the journal</small>
        </a>
        <a className="widget sites" href={'#projects/' + gallery}>
          {shots.map((src, i) => (
            <img
              key={src}
              src={src}
              alt=""
              draggable={false}
              style={{ animationDelay: i * 5 + 's' }}
            />
          ))}
          <span>Creative Websites</span>
          <small>Open the gallery</small>
        </a>
        <h3>Learning &amp; Building</h3>
        <dl className="skills">
          {profile.learning.map(({ picture, short, topic, text }, i) => (
            <div key={topic} data-chosen={i === skill || undefined}>
              <dt>
                <button
                  className="widget"
                  aria-pressed={i === skill}
                  aria-label={topic}
                  onClick={() => setSkill(i)}
                  onPointerEnter={(event) => event.pointerType === 'mouse' && setSkill(i)}
                >
                  <img src={picture} alt="" draggable={false} />
                  <span>{short}</span>
                </button>
              </dt>
              <dd>
                <strong>{topic}</strong>
                {text}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Showcased({
  project,
  away,
  playing,
}: {
  project: Project
  away: boolean
  playing: boolean
}) {
  const [still, setStill] = useState(0)
  const { name, description, contribution, tools, previews } = project
  const { video, src, alt } = previews[still]
  const player = useRef<HTMLVideoElement>(null)
  // The picture, full size. A modal dialog is drawn above the room and its
  // camera, so it stays sharp.
  const [big, setBig] = useState(false)
  useEffect(() => {
    if (playing) return
    player.current?.pause()
    setBig(false)
  }, [playing])
  return (
    <article
      className="project"
      data-project={project.id}
      data-away={away || undefined}
      inert={away}
    >
      <div className="project-preview">
        <div className="stills">
          {previews.map((preview, n) => (
            <img
              key={preview.src}
              src={preview.src}
              alt={preview.alt}
              draggable={false}
              aria-hidden={n !== still}
              style={{ '--side': Math.sign(n - still) } as CSSProperties}
            />
          ))}
          {video && !away && (
            <video
              key={video}
              ref={player}
              src={video}
              poster={src}
              aria-label={alt}
              controls
              playsInline
              preload="none"
            />
          )}
          {!video && (
            <button className="enlarge" aria-label="Enlarge picture" onClick={() => setBig(true)}>
              <span>Click to enlarge</span>
            </button>
          )}
        </div>
      </div>
      {previews.length > 1 && (
        <div className="picks" role="group" aria-label={'Previews of ' + name}>
          {previews.map(({ src, caption }, n) => (
            <button
              key={src}
              aria-current={n === still ? 'true' : undefined}
              onClick={() => setStill(n)}
            >
              {caption}
            </button>
          ))}
        </div>
      )}
      <div className="project-text">
        <div>
          <h2 tabIndex={-1}>{name}</h2>
          <p>{description}</p>
        </div>
        <div>
          <h3>My contribution</h3>
          <p>{contribution}</p>
          {!!tools?.length && <p className="tools">{tools.join(', ')}</p>}
        </div>
      </div>
      {big && (
        <dialog
          className="lightbox"
          aria-label={alt}
          ref={(node) => {
            if (node && !node.open) node.showModal()
          }}
          onClose={() => setBig(false)}
          onClick={() => setBig(false)}
          // Escape closes the picture and nothing behind it.
          onKeyDown={(event) => event.key === 'Escape' && event.stopPropagation()}
        >
          <img src={src} alt={alt} draggable={false} />
          <button aria-label="Close picture">Close</button>
        </dialog>
      )}
    </article>
  )
}

const edges = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se']
const heading = '.project:not([data-away]) h2'
// What stands on the desktop: the projects, and the way to the websites.
const shortcuts = [
  ...projects.map(({ id, name, icon }) => ({ id, name, icon })),
  { id: gallery, name: 'Creative Websites', icon: '/projects/websites.svg' },
]

// The computer on the desk. It is laid out at the size of the view, which it
// fills once the camera arrives, and scaled down to fit the monitor until then.
export function Desktop({
  active,
  quiet,
  wanted,
  follow: report,
}: {
  active: boolean
  // The room has loaded and its entrance is over.
  quiet: boolean
  // The project to show, the profile, the websites, or none for the showcase as it was.
  wanted: ReturnType<typeof currentPlace>
  // Hears what is in front: a project, a website, their gallery or the profile.
  follow: (id?: string) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const showcase = useRef<HTMLElement>(null)
  const browser = useRef<HTMLElement>(null)
  const [state, setState] = useState<'new' | 'open' | 'minimized' | 'closed'>('new')
  // The project on show, and the one that fades out behind it.
  const [shown, setShown] = useState<{ id: string; last?: string }>({ id: projects[0].id })
  // Where the visitor put the window. Until then it finds its own place.
  const [placed, setPlaced] = useState<Box | null>(null)
  const [maximized, setMaximized] = useState(false)
  // From the middle of the window to its button in the taskbar.
  const [away, setAway] = useState({ x: 0, y: 0 })
  // The browser covers the desktop, so it is in front whenever it is open.
  const [web, setWeb] = useState<BrowserState>('new')
  const [webAway, setWebAway] = useState({ x: 0, y: 0 })
  const surfing = web === 'open'
  const [selected, select] = useState<string | null>(null)
  const [icons, setIcons] = useState<Record<string, { x: number; y: number }>>({})
  const [small, setSmall] = useState(compact)
  const [, measure] = useState({})
  // While the profile has the attention, the window is not in front.
  const [about, setAbout] = useState(false)
  const open = state === 'open'
  const front = open && !about && !surfing
  const place = surfing ? gallery : about ? me : open ? shown.id : undefined
  const project = projects.find(({ id }) => id === shown.id)!
  const box = placed ?? home()
  const full = maximized || small

  const pick = useCallback(
    (id: string) => setShown((now) => (now.id === id ? now : { id, last: now.id })),
    [],
  )
  const focus = useRef<string | null>(null)
  const show = useCallback((id?: string) => {
    if (id) pick(id)
    focus.current = heading
    setAbout(false)
    minimizeBrowser()
    setState('open')
  }, [])
  // From the middle of a window to its button in the taskbar.
  function wayTo(name: string, window: HTMLElement) {
    const button = root.current!.querySelector(`[data-task="${name}"]`)!.getBoundingClientRect()
    const frame = window.getBoundingClientRect()
    const scale = root.current!.getBoundingClientRect().width / root.current!.offsetWidth
    return {
      x: (button.x + button.width / 2 - frame.x - frame.width / 2) / scale,
      y: (button.y + button.height / 2 - frame.y - frame.height / 2) / scale,
    }
  }
  function minimize() {
    focus.current = '[data-task="projects"]'
    setAway(wayTo('projects', showcase.current!))
    setState('minimized')
  }
  // Whatever else comes forward puts the browser away, with its website as it was.
  function minimizeBrowser() {
    if (browser.current?.dataset.state !== 'open') return
    setWebAway(wayTo(gallery, browser.current))
    setWeb('minimized')
  }
  const browse = useCallback(() => {
    focus.current = '.browser h2'
    setAbout(false)
    setWeb('open')
  }, [])
  function close() {
    focus.current = `[data-icon="${shown.id}"]`
    setState('closed')
  }
  // In a row of projects, the one on show stays in sight.
  const list = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => {
    const item = list.current?.querySelector<HTMLElement>('[aria-current]')?.parentElement
    if (!item) return
    list.current!.scrollLeft = item.offsetLeft - (list.current!.clientWidth - item.offsetWidth) / 2
    list.current!.scrollTop = item.offsetTop - (list.current!.clientHeight - item.offsetHeight) / 2
  }, [shown.id, small])
  // Opens the showcase while the room is quiet. Drawing it for the first time
  // would hold up the camera on its way to the monitor.
  const [prepared, prepare] = useState(false)
  useEffect(() => {
    if (!quiet) return
    const timer = setTimeout(async () => {
      const images = projects[0].previews.map(({ src }) => Object.assign(new Image(), { src }))
      await Promise.allSettled(images.map((image) => image.decode()))
      prepare(true)
      if (!compact()) setState((now) => (now === 'new' ? 'open' : now))
    }, 700)
    return () => clearTimeout(timer)
  }, [quiet])

  // A visit opens the showcase. The link to About turns to the profile, with the
  // showcase beside it unless the visitor has put that away.
  const expected = useRef<string | undefined>(undefined)
  const visiting = useRef(false)
  useLayoutEffect(() => {
    const returning = active && !visiting.current
    visiting.current = active
    expected.current = wanted.id
    setAbout(active && wanted.id === me)
    if (!active) return
    if (wanted.sites) return browse()
    // From the room, the websites are still where the visitor left them.
    if (!wanted.id && returning && browser.current?.dataset.state === 'open') {
      focus.current = '.browser h2'
      return
    }
    if (wanted.id !== me) return show(wanted.id)
    minimizeBrowser()
    if (!compact()) setState((now) => (now === 'new' ? 'open' : now))
    focus.current = '.desk-profile'
  }, [active, wanted, show, browse])
  // On a phone the window covers the profile, so it makes way.
  useLayoutEffect(() => {
    if (!small || !about || !open) return
    minimize()
    focus.current = '.desk-profile'
  }, [small, about])
  useLayoutEffect(() => {
    if (!focus.current || !active) return
    const target = root.current!.querySelector<HTMLElement>(focus.current)
    target?.focus({ preventScroll: true })
    // The window may not be there until the next update.
    if (target && target === document.activeElement) focus.current = null
  })
  // The address names the project in front, so it can be shared.
  useEffect(() => {
    if (!active || (expected.current && expected.current !== place)) return
    expected.current = undefined
    report(place)
  }, [active, place, report])

  useEffect(() => {
    function resize() {
      setSmall(compact())
      setPlaced((now) => now && keep(now))
      setIcons({})
      measure({})
    }
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  const dragged = useRef(false)
  function dragIcon(event: PointerEvent<HTMLElement>, id: string) {
    dragged.current = false
    select(id)
    if (small) return
    const button = event.currentTarget
    const from = icons[id] ?? { x: 0, y: 0 }
    const { width, top, bottom } = space()
    const home = {
      x: button.offsetLeft + button.parentElement!.offsetLeft,
      y: button.offsetTop + button.parentElement!.offsetTop,
    }
    follow(event, (dx, dy) => {
      if (!dragged.current && Math.hypot(dx, dy) < 6) return
      dragged.current = true
      setIcons((all) => ({
        ...all,
        [id]: {
          x: clamp(from.x + dx, 8 - home.x, width - 8 - button.offsetWidth - home.x),
          y: clamp(from.y + dy, top - home.y, bottom - 8 - button.offsetHeight - home.y),
        },
      }))
    })
  }

  return (
    <div className="computer" inert={!active}>
      <img className="desk-wallpaper" src="/projects/wallpaper.webp" alt="" draggable={false} />
      <div
        className="desktop"
        ref={root}
        data-small={small || undefined}
        onPointerDown={(event) => !(event.target as HTMLElement).closest('button') && select(null)}
      >
        <h1 className="unseen" tabIndex={-1} id={active ? 'page-title' : undefined}>
          {about ? titles.about : titles.projects}
        </h1>
        <ul className="desk-icons" aria-label="Desktop" inert={surfing}>
          {shortcuts.map(({ id, name, icon }) => {
            const at = icons[id]
            return (
              <li key={id}>
                <button
                  data-icon={id}
                  data-selected={selected === id || undefined}
                  style={at && { translate: `${at.x}px ${at.y}px` }}
                  onPointerDown={(event) => dragIcon(event, id)}
                  onClick={() => {
                    // The click that ends a drag does not open anything.
                    if (dragged.current) dragged.current = false
                    else if (id === gallery) browse()
                    else show(id)
                  }}
                >
                  <img src={icon} alt="" draggable={false} />
                  <span>{name}</span>
                </button>
              </li>
            )
          })}
        </ul>

        <Profile current={about} />

        <section
          className="window"
          ref={showcase}
          data-state={state}
          data-full={full || undefined}
          data-front={front || undefined}
          aria-label="Project showcase"
          inert={!open || surfing}
          style={
            {
              ...(!full && { left: box.x, top: box.y, width: box.w, height: box.h }),
              '--away-x': away.x + 'px',
              '--away-y': away.y + 'px',
            } as CSSProperties
          }
          onPointerDownCapture={() => setAbout(false)}
          onFocusCapture={() => setAbout(false)}
        >
          <div
            className="window-bar"
            onPointerDown={(event) => {
              if (full || (event.target as HTMLElement).closest('button')) return
              follow(event, (dx, dy) => setPlaced(keep({ ...box, x: box.x + dx, y: box.y + dy })))
            }}
            onDoubleClick={(event) => {
              if (!(event.target as HTMLElement).closest('button')) setMaximized(!maximized)
            }}
          >
            <span className="window-name">Projects</span>
            <button aria-label="Minimize projects" onClick={minimize}>
              <Glyph d="M1.500 6h9" />
            </button>
            {!small && (
              <button
                aria-label={(maximized ? 'Restore' : 'Maximize') + ' projects'}
                onClick={() => setMaximized(!maximized)}
              >
                <Glyph
                  d={
                    maximized
                      ? 'M1.500 4h6.500v6.500H1.500ZM4 4V1.500h6.500V8H8'
                      : 'M1.500 1.500h9v9h-9Z'
                  }
                />
              </button>
            )}
            <button className="window-close" aria-label="Close projects" onClick={close}>
              <Glyph d="m2 2 8 8M10 2l-8 8" />
            </button>
          </div>
          <div className="window-body">
            <div className="projects" data-many={projects.length > 1 || undefined}>
              {projects.length > 1 && (
                <ul className="project-list" ref={list} aria-label="Projects">
                  {projects.map(({ id, name, icon, previews }) => (
                    <li key={id}>
                      <button
                        aria-current={id === shown.id ? 'true' : undefined}
                        onClick={() => pick(id)}
                      >
                        <img src={previews[0]?.src ?? icon} alt="" draggable={false} />
                        <span>{name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="project-stage">
                {(prepared || state !== 'new') &&
                  projects
                    .filter(({ id }) => id === shown.id || id === shown.last)
                    .map((item) => (
                      <Showcased
                        key={item.id}
                        project={item}
                        away={item !== project}
                        playing={active && open && !surfing && item === project}
                      />
                    ))}
              </div>
            </div>
          </div>
          {!full &&
            edges.map((edge) => (
              <span
                key={edge}
                className="window-edge"
                data-edge={edge}
                onPointerDown={(event) => {
                  const { width, top, bottom } = space()
                  const [right, base] = [box.x + box.w, box.y + box.h]
                  follow(event, (dx, dy) => {
                    const next = { ...box }
                    if (edge.includes('e')) next.w = clamp(box.w + dx, smallest.w, width - box.x)
                    if (edge.includes('s')) next.h = clamp(box.h + dy, smallest.h, bottom - box.y)
                    if (edge.includes('w')) {
                      next.x = clamp(box.x + dx, 0, right - smallest.w)
                      next.w = right - next.x
                    }
                    if (edge.includes('n')) {
                      next.y = clamp(box.y + dy, top, base - smallest.h)
                      next.h = base - next.y
                    }
                    setPlaced(next)
                  })
                }}
              />
            ))}
        </section>

        {web !== 'new' && (
          <Browser
            ref={browser}
            state={web}
            away={webAway}
            minimize={() => {
              minimizeBrowser()
              focus.current = `[data-task="${gallery}"]`
            }}
            close={() => {
              focus.current = `[data-icon="${gallery}"]`
              setWeb('closed')
            }}
          />
        )}

        <div className="taskbar">
          <div className="tasks" role="group" aria-label="Taskbar">
            <button
              data-task="projects"
              data-running={open || state === 'minimized' || undefined}
              aria-pressed={front}
              aria-label="Projects"
              title="Projects"
              onClick={() => (front ? minimize() : show())}
            >
              <img src={project.icon} alt="" draggable={false} />
            </button>
            <button
              data-task={gallery}
              data-running={surfing || web === 'minimized' || undefined}
              aria-pressed={surfing}
              aria-label="Creative Websites"
              title="Creative Websites"
              onClick={() => (surfing ? minimizeBrowser() : browse())}
            >
              <img src="/projects/websites.svg" alt="" draggable={false} />
            </button>
          </div>
          <Clock />
        </div>
      </div>
    </div>
  )
}
