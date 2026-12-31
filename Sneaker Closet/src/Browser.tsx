import { useState, type CSSProperties, type Ref } from 'react'
import { statusLabels, websites, type Website } from './websites'

const paths = {
  open: 'M6 3.500H3.500v9h9V10M9 3h4v4M13 3 7.500 8.500',
  minimize: 'M3 8h10',
  close: 'm3.500 3.500 9 9M12.500 3.500l-9 9',
}
function Glyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16">
      <path d={paths[name]} />
    </svg>
  )
}

const addressOf = (site: Website) =>
  site.liveUrl ?? (import.meta.env.DEV ? site.localUrl : undefined)

function Picture({ site }: { site: Website }) {
  const [failed, fail] = useState(false)
  return (
    <span className="site-picture">
      {site.thumbnail && !failed ? (
        <img src={site.thumbnail} alt="" draggable={false} onError={() => fail(true)} />
      ) : (
        <span aria-hidden="true">{site.name}</span>
      )}
    </span>
  )
}

function Status({ site }: { site: Website }) {
  return (
    <span className="site-status" data-status={site.status}>
      {statusLabels[site.status]}
    </span>
  )
}

function Gallery() {
  return (
    <div className="gallery-page">
      <h2 tabIndex={-1}>Creative Websites</h2>
      <p>Sites I designed and built. Each one opens in a new tab.</p>
      <ul className="site-cards">
        {websites.map((site) => {
          const url = addressOf(site)
          return (
            <li key={site.id}>
              <article className="site-card">
                <Picture site={site} />
                <div>
                  <h3>
                    {url ? (
                      // Covers the whole card.
                      <a data-site={site.id} href={url} target="_blank" rel="noopener">
                        {site.name}
                      </a>
                    ) : (
                      site.name
                    )}
                  </h3>
                  <div className="site-facts">
                    <span>{site.category}</span>
                    <Status site={site} />
                  </div>
                  <p>{site.description}</p>
                  {url && (
                    <span className="site-visit" aria-hidden="true">
                      Visit website
                      <Glyph name="open" />
                    </span>
                  )}
                </div>
              </article>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export type BrowserState = 'new' | 'open' | 'minimized' | 'closed'

// A window that always fills the screen below the header, for the gallery.
export function Browser({
  ref,
  state,
  away,
  minimize,
  close,
}: {
  ref: Ref<HTMLElement>
  state: BrowserState
  // From the middle of the window to its button in the taskbar.
  away: { x: number; y: number }
  minimize: () => void
  close: () => void
}) {
  const open = state === 'open'
  return (
    <section
      className="window browser"
      ref={ref}
      data-state={state}
      data-front={open || undefined}
      aria-label="Creative Websites"
      inert={!open}
      style={{ '--away-x': away.x + 'px', '--away-y': away.y + 'px' } as CSSProperties}
    >
      <div className="window-bar">
        <span className="window-name">Creative Websites</span>
        <button aria-label="Minimize websites" onClick={minimize}>
          <Glyph name="minimize" />
        </button>
        <button className="window-close" aria-label="Close websites" onClick={close}>
          <Glyph name="close" />
        </button>
      </div>
      <div className="window-body">
        <Gallery />
      </div>
    </section>
  )
}
