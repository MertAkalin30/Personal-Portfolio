import { useLayoutEffect, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { photoMotion, type Mode } from './photoMotion'
import { carousel } from './carousel'
import { collection, displaysFor } from './collection'
import { photoURL, details, type Feature } from './photographs'
import '@fontsource-variable/manrope'
import './style.css'

const paths = {
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  expand: 'M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5',
  shrink: 'M4 9h5V4 M15 4v5h5 M9 20v-5H4 M15 20v-5h5',
  inspect: 'M19 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM17 16l5 6M8 10h6m-3-3v6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  reset: 'M4 10a8 8 0 1 1 1.3 7 M4 4v6h6',
  back: 'M20 12H4m7 7-7-7 7-7',
  close: 'M6 6l12 12M6 18 18 6',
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
      <path d={paths[name]} />
    </svg>
  )
}

function Header() {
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
      <div className="brand">
        <svg width="37" height="33" viewBox="0 0 40 34" fill="currentColor" aria-hidden="true">
          <path d="m1 10 24-9 13 5-24 9zM1 14l13 5 24-9v5l-24 9-13-5zm0 9 13 5 24-9v5l-24 9-13-5z" />
        </svg>
        Sneaker Closet
      </div>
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

const displays = displaysFor(collection)
const single = collection.length === 1
const label = single ? 'view' : 'sneaker'
const slots = displays.length === 1 ? 1 : displays.length <= 3 ? 3 : 5
const number = (n: number) => String(n).padStart(2, '0')
const galleries = displays.map(({ shoe, photo }) => [
  photo,
  ...shoe.images.filter((image) => image !== photo),
])

function App() {
  const root = useRef<HTMLElement>(null)
  const rail = useRef<ReturnType<typeof carousel>>(null)
  const api = useRef<ReturnType<typeof photoMotion>>(null)
  const [mode, setMode] = useState<Mode>('shelf')
  const [current, setCurrent] = useState(0)
  const [active, setView] = useState(0)
  const [pin, setPin] = useState<Feature | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [failed, fail] = useState<string[]>([])
  const { shoe, photo, index } = displays[current]
  const views = galleries[current]
  const inspect = mode === 'inspect'
  const browsing = mode === 'shelf'
  const markFailed = (file: string) =>
    fail((files) => (files.includes(file) ? files : [...files, file]))
  const unavailable = failed.includes(photo.file)
  useLayoutEffect(() => {
    const controller = carousel(root.current!, displays, setCurrent, () => {
      setView(0)
      setMode('pulling')
    })
    rail.current = controller
    return () => controller.destroy()
  }, [])
  useLayoutEffect(() => {
    if (browsing) return
    const controller = photoMotion(root.current!, views, setMode, setView, setPin)
    api.current = controller
    return () => controller.destroy()
  }, [browsing, views])
  return (
    <main ref={root} data-mode={mode} className={loaded ? 'ready' : ''}>
      <div className="room" aria-hidden="true">
        <div className="beam">
          <div className="light" />
        </div>
        <div className="wall" />
      </div>
      <div className="track" aria-hidden="true">
        {Array.from({ length: slots }, (_, i) => (
          <div className="display" key={i}>
            <div className="shelf">
              <div className="stone" />
              <div className="lip" />
            </div>
            <div className="shadow" />
            <img
              className="cutout"
              draggable={false}
              alt=""
              onLoad={(e) => {
                if (e.currentTarget.parentElement?.hasAttribute('data-center')) setLoaded(true)
              }}
              onError={(e) => {
                e.currentTarget.dataset.error = 'true'
                markFailed(e.currentTarget.dataset.file!)
                if (e.currentTarget.parentElement?.hasAttribute('data-center')) setLoaded(true)
              }}
            />
          </div>
        ))}
      </div>
      {!browsing && (
        <div className="stage">
          {views.map((view, i) => (
            <div
              className="slide"
              key={view.file}
              data-file={view.file}
              aria-hidden={active !== i}
              data-failed={failed.includes(view.file) ? 'true' : undefined}
            >
              <img
                draggable={false}
                src={photoURL(view)}
                alt={view.alt}
                fetchPriority={i === 0 ? 'high' : 'low'}
                onError={() => markFailed(view.file)}
              />
              {active === i && inspect && (
                <div className="pins">
                  {view.pins.map(([key, x, y]) => (
                    <button
                      key={key}
                      style={{ left: x + '%', top: y + '%' }}
                      aria-label={details[key][0]}
                      aria-pressed={pin === key}
                      onClick={() => api.current?.focus(key)}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <Header />
      {!loaded && (
        <span role="status" className="loading">
          Lighting the exhibition
        </span>
      )}
      {browsing && loaded && (
        <>
          {unavailable && (
            <div className="error" role="alert">
              Photograph unavailable
            </div>
          )}
          <footer className="browse">
            <div className="caption" aria-live="polite" aria-atomic="true">
              <div className="eyebrow">Collection {single && '01 / 01'}</div>
              <div className="identity" key={shoe.id}>
                <h1>{shoe.name}</h1>
                <div className="palette">
                  {shoe.swatches && (
                    <span aria-hidden="true">
                      {shoe.swatches.map((color) => (
                        <i key={color} style={{ backgroundColor: color }} />
                      ))}
                    </span>
                  )}
                  {shoe.colorway}{' '}
                  {shoe.code && (
                    <>
                      <b /> {shoe.code}
                    </>
                  )}
                </div>
              </div>
            </div>
            {displays.length > 1 && (
              <div
                className="switcher"
                role="group"
                aria-label={single ? 'Shelf views' : 'Browse collection'}
              >
                <button
                  className="round"
                  aria-label={'Previous ' + label}
                  onClick={() => rail.current?.step(-1)}
                >
                  <Icon name="previous" />
                </button>
                <div className="progress" aria-live="polite">
                  <span key={current}>
                    {single
                      ? photo.title + ' view'
                      : number(index + 1) + ' / ' + number(collection.length)}
                  </span>
                  <div className="meter">
                    <div
                      style={{
                        width: 100 / displays.length + '%',
                        transform: 'translateX(' + current * 100 + '%)',
                      }}
                    />
                  </div>
                </div>
                <button
                  className="round"
                  aria-label={'Next ' + label}
                  onClick={() => rail.current?.step(1)}
                >
                  <Icon name="next" />
                </button>
              </div>
            )}
            <button
              className="primary"
              onClick={() => (unavailable ? location.reload() : rail.current?.inspect())}
            >
              <Icon name={unavailable ? 'reset' : 'inspect'} />
              {unavailable ? 'Try again' : 'Inspect sneaker'}
            </button>
          </footer>
        </>
      )}
      {inspect && (
        <footer className="inspect">
          <button className="back" onClick={() => api.current?.back()}>
            <Icon name="back" />
            Return to closet
          </button>
          <div className="toolbar">
            {pin ? (
              <section aria-live="polite">
                <div>
                  <h2>{details[pin][0]}</h2>
                  <button aria-label="Close detail" onClick={() => api.current?.reset()}>
                    <Icon name="close" />
                  </button>
                </div>
                <p>{details[pin][1]}</p>
              </section>
            ) : (
              <div className="guide">
                <button aria-label="Zoom out" onClick={() => api.current?.zoomBy(0.77)}>
                  <Icon name="minus" />
                </button>
                <span className="mouse">Scroll to zoom</span>
                <span className="touch">Pinch to zoom</span>
                <b />
                <span>Drag to pan</span>
                <button aria-label="Zoom in" onClick={() => api.current?.zoomBy(1.3)}>
                  <Icon name="plus" />
                </button>
              </div>
            )}
            {views.length > 1 && (
              <nav aria-label="Photographic views">
                {views.map(
                  ({ title, file }, i) =>
                    !failed.includes(file) && (
                      <button
                        key={file}
                        aria-pressed={active === i}
                        onClick={() => api.current?.switchTo(i)}
                      >
                        <img src={photoURL(views[i])} alt="" draggable={false} />
                        {title}
                      </button>
                    ),
                )}
              </nav>
            )}
          </div>
          <button className="reset" onClick={() => api.current?.reset()}>
            <Icon name="reset" />
            Reset view
          </button>
        </footer>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
