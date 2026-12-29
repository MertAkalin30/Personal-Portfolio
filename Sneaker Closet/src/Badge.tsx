import type { CSSProperties, ReactNode, RefObject } from 'react'
import { credentials, issuers, type Credential } from './credentials'
import './badge.css'

// Drawn on a 24 x 24 grid.
const symbols: Record<Credential['symbol'], string> = {
  // Candles of a price chart.
  markets:
    'M6 9.500v8M12 5.500v9M18 3.500v9M4.500 11.500h3v4h-3zM10.500 7.500h3v5h-3zM16.500 5.500h3v5h-3z',
  // Columns under a roof.
  finance: 'M4 9.500 12 5l8 4.500zM6.500 12v5M12 12v5M17.500 12v5M4.500 19.500h15',
  // Everything leads inward.
  sales:
    'M12 3.500v8.500M9 9.200l3 3 3-3M6.200 8.500a7.500 7.500 0 1 0 11.600 0M9.300 14a3.500 3.500 0 0 0 5.400 0',
}

// An enamel pin. Its size is the font size around it. The pins on the cork are too
// small for the logo and show only the symbol.
export function Badge({ credential, small }: { credential: Credential; small?: boolean }) {
  const { enamel, relief, logo, span } = issuers[credential.issuer]
  return (
    <span
      className="badge"
      data-small={small || undefined}
      style={{ '--enamel': enamel, '--relief': relief, '--span': span } as CSSProperties}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={symbols[credential.symbol]} />
      </svg>
      {!small && (
        <span className="badge-logo">
          <img src={logo} alt="" draggable={false} />
        </span>
      )}
    </span>
  )
}

// The row on the résumé page and below the open credential.
export function Badges({ current }: { current?: string }) {
  const index = credentials.findIndex(({ id }) => id === current)
  return (
    <ul
      className="badge-row"
      aria-label="Credentials"
      style={{ '--index': Math.max(0, index) } as CSSProperties}
    >
      {credentials.map((credential) => (
        <li key={credential.id}>
          <a
            className="badge-link"
            href={'#resume/' + credential.id}
            aria-label={credential.name}
            aria-current={current === credential.id ? 'true' : undefined}
          >
            <Badge credential={credential} />
          </a>
        </li>
      ))}
      {index >= 0 && <li className="badge-mark" aria-hidden="true" />}
    </ul>
  )
}

// The same pins on the cork, below the résumé.
export function BoardBadges({ inert }: { inert: boolean }) {
  return (
    <div className="board-badges" inert={inert}>
      {credentials.map((credential) => (
        <a
          key={credential.id}
          className="badge-link"
          href={'#resume/' + credential.id}
          aria-label={credential.name}
        >
          <Badge credential={credential} small />
          <span className="label">{credential.name}</span>
        </a>
      ))}
    </div>
  )
}

const format = (date: string) =>
  new Date(date + (date.length > 7 ? 'T12:00' : '-01T12:00')).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: date.length > 7 ? 'numeric' : undefined,
  })
const two = (n: number) => String(n).padStart(2, '0')
const caption = ({ issuer, completed }: Credential) =>
  issuer + (completed ? ' · ' + format(completed) : '')

// Faint line work behind the badge: a price chart, the columns and curve of a
// financial report, and rings that lead inward.
const bars = [34, 52, 44, 70, 62, 88, 80, 112, 104, 138, 128, 160]
const backdrops: Record<Credential['symbol'], ReactNode> = {
  markets: (
    <>
      <path d="M0 90h600M0 180h600M0 270h600M0 360h600M0 450h600" opacity="0.4" />
      <path
        d="M0 402 46 372 88 390 132 318 176 342 214 268 262 300 306 226 352 252 398 170 440 204 492 118 540 146 600 74"
        strokeWidth="2"
      />
      <path d="M0 436C120 420 180 352 290 316S470 214 600 150" strokeDasharray="3 8" />
      {[46, 132, 214, 306, 398, 492].map((x, i) => (
        <path key={x} d={`M${x} ${330 - i * 52}v96M${x - 7} ${354 - i * 52}h14v46h-14Z`} />
      ))}
    </>
  ),
  finance: (
    <>
      <path d="M0 450h600M0 360h600M0 270h600M0 180h600" opacity="0.4" />
      {bars.map((tall, i) => (
        <path key={i} d={`M${18 + i * 49} 450v${-tall * 1.7}h25v${tall * 1.7}`} />
      ))}
      <path d="M0 330C110 190 220 150 330 132S520 112 600 106" strokeWidth="2" />
      <path d="M0 372C120 262 230 222 340 204S520 178 600 172" strokeDasharray="3 8" />
    </>
  ),
  sales: (
    <>
      {[70, 120, 172, 226, 282].map((r, i) => (
        <path
          key={r}
          d={`M${300 - r} 262a${r} ${r} 0 1 0 ${r * 1.7} ${-r * 0.72}`}
          strokeDasharray={i % 2 ? '3 9' : undefined}
        />
      ))}
      <path
        d="M20 40 210 190m0 0-6-26m6 26-26-4M580 60 394 194m0 0 25-5m-25 5 5-25M300 566V356m0 0-14 22m14-22 14 22"
        strokeWidth="1.6"
      />
    </>
  ),
}

// Every credential keeps its place, so the badge, the words and the light hand
// over to the next one and can turn around part way.
export function CredentialGallery({
  credential,
  heading,
}: {
  credential: Credential
  heading: RefObject<HTMLHeadingElement | null>
}) {
  const index = credentials.indexOf(credential)
  const layer = (i: number) => ({
    'data-active': i === index,
    style: {
      '--side': Math.sign(i - index),
      '--light': issuers[credentials[i].issuer].light,
    } as CSSProperties,
  })
  return (
    <div className="credential">
      <h1 className="unseen" ref={heading} tabIndex={-1} id="page-title">
        {credential.name}
      </h1>
      <p className="unseen" role="status">
        {credential.name}, {caption(credential)}. {credential.summary}
      </p>
      <div className="credential-stage" aria-hidden="true">
        {credentials.map((item, i) => (
          <div className="credential-scene" key={item.id} {...layer(i)}>
            <svg viewBox="0 0 600 560">{backdrops[item.symbol]}</svg>
          </div>
        ))}
        {credentials.map((item, i) => (
          <div className="credential-badge" key={item.id} {...layer(i)}>
            <Badge credential={item} />
          </div>
        ))}
      </div>
      <div className="credential-words" aria-hidden="true">
        {credentials.map((item, i) => (
          <div key={item.id} {...layer(i)}>
            <strong>{item.name}</strong>
            <span>{caption(item)}</span>
            <p>{item.summary}</p>
          </div>
        ))}
      </div>
      <div className="credential-picker">
        <Badges current={credential.id} />
        <span className="credential-count" aria-hidden="true">
          <b key={index}>{two(index + 1)}</b> / {two(credentials.length)}
        </span>
      </div>
    </div>
  )
}
