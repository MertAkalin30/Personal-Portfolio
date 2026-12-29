import { useEffect, useId, useRef, useState } from 'react'
import { profile } from './profile'

const icons = {
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  done: 'M5 12.5l4.5 4.5L19 7.5',
}

function CopyEmail() {
  const [result, report] = useState<'copied' | 'failed' | null>(null)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy() {
    let next: 'copied' | 'failed' = 'copied'
    try {
      await navigator.clipboard.writeText(profile.email)
    } catch {
      next = 'failed'
    }
    report(next)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => report(null), 1800)
  }
  return (
    <span className="copy-action" data-result={result ?? undefined}>
      <button type="button" className="copy-email" aria-label="Copy email address" onClick={copy}>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path className="copy-icon" d={icons.copy} />
          <path className="done-icon" d={icons.done} pathLength="1" />
        </svg>
      </button>
      <span className="copy-result" role="status">
        {result === 'copied' ? 'Copied' : result === 'failed' ? 'Couldn’t copy' : ''}
      </span>
    </span>
  )
}

const newTab = {
  href: profile.linkedin,
  target: '_blank',
  rel: 'noopener noreferrer',
  'aria-label': 'LinkedIn (opens in a new tab)',
}

export function ContactMethods() {
  return (
    <div className="contact-methods">
      <div className="contact-email">
        <a href={'mailto:' + profile.email}>{profile.email}</a>
        <CopyEmail />
      </div>
      <a className="contact-linkedin" {...newTab}>
        LinkedIn
      </a>
    </div>
  )
}

// Glow comes from stacked translucent strokes. A blur filter would have to be
// computed again on every frame of the drift.
const glow = [
  [84, 0.035],
  [56, 0.05],
  [34, 0.08],
  [18, 0.14],
  [8, 0.3],
  [2.5, 1],
]
const trails = [
  {
    name: 'upper',
    colors: ['#3a35b8', '#3f7bff', '#2a49c8'],
    fades: [0.15, 1, 0.25],
    line: 'M-40 316C110 232 222 196 282 40L306-40',
    area: 'M-40 316C110 232 222 196 282 40L306-40H-40Z',
  },
  {
    name: 'arc',
    colors: ['#5a3fd0', '#3350c8', '#223a90'],
    fades: [0.35, 0.3, 0],
    line: 'M-40 470C50 280 180 130 430 88',
  },
  {
    name: 'lower',
    colors: ['#1d2f86', '#2f62ff', '#5b9bff'],
    fades: [0, 0.75, 1],
    line: 'M-40 1300C100 1150 210 1130 330 1155C480 1180 640 1120 754 985',
    area: 'M-40 1300C100 1150 210 1130 330 1155C480 1180 640 1120 754 985V820H-40Z',
  },
  {
    name: 'violet',
    colors: ['#2a2f9c', '#5a4bff', '#6a45d8'],
    fades: [0.2, 1, 0.5],
    line: 'M90 1480C310 1310 440 1390 560 1322C665 1255 650 1120 754 1000',
  },
]

export function Wallpaper() {
  const id = useId()
  return (
    <div className="wallpaper" aria-hidden="true">
      {trails.map(({ name, colors, fades, line, area }) => (
        <svg
          key={name}
          className={'trail-' + name}
          viewBox="0 0 714 1452"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={id + name} gradientUnits="userSpaceOnUse" x2="714" y2="0">
              {colors.map((color, i) => (
                <stop
                  key={color}
                  offset={name === 'upper' ? i * 0.22 : name === 'arc' ? i * 0.3 : i / 2}
                  stopColor={color}
                  stopOpacity={fades[i]}
                />
              ))}
            </linearGradient>
            {area && (
              <linearGradient
                id={id + name + 'area'}
                gradientUnits="userSpaceOnUse"
                {...(name === 'upper'
                  ? { x1: 215, y1: 190, x2: 95, y2: 60 }
                  : { x1: 610, y1: 1110, x2: 540, y2: 930 })}
              >
                <stop stopColor="#2550d8" stopOpacity="0.42" />
                <stop offset="0.35" stopColor="#1b36a0" stopOpacity="0.16" />
                <stop offset="1" stopColor="#101c58" stopOpacity="0" />
              </linearGradient>
            )}
          </defs>
          {area && <path d={area} fill={`url(#${id + name}area)`} />}
          {glow.map(([width, opacity]) => (
            <path
              key={width}
              d={line}
              fill="none"
              stroke={`url(#${id + name})`}
              strokeWidth={width}
              strokeOpacity={opacity}
            />
          ))}
        </svg>
      ))}
    </div>
  )
}

function StatusBar() {
  return (
    <div className="status-bar" aria-hidden="true">
      <span>9:41</span>
      <svg viewBox="0 0 138 26">
        <path d="M2 18h4v6H2zM11 14h4v10h-4zM20 9h4v15h-4zM29 3h4v21h-4z" />
        <path
          className="wifi"
          d="M47 10a18 18 0 0 1 26 0M52 15.500a11 11 0 0 1 16 0M57.500 20.500a4 4 0 0 1 5 0"
        />
        <rect className="cell" x="88" y="3" width="42" height="21" rx="6" />
        <rect x="91" y="6" width="36" height="15" rx="3.500" />
        <path d="M133 10v7a4 4 0 0 0 0-7Z" />
      </svg>
    </div>
  )
}

export function ContactCard() {
  return (
    <div className="contact-card" role="group" aria-label="Contact card">
      <StatusBar />
      <div className="monogram" aria-hidden="true">
        {profile.fullName[0]}
      </div>
      <strong className="card-name">{profile.fullName}</strong>
      <span className="card-place">{profile.place}</span>
      <span className="card-status">{profile.contact.split('.')[0]}</span>
      <div className="card-method">
        <a href={'mailto:' + profile.email} aria-label={'Email ' + profile.email}>
          <svg className="tile" aria-hidden="true" viewBox="0 0 75 75">
            <path d="M14 27v24a5 5 0 0 0 5 5h37a5 5 0 0 0 5-5V27L41 43a6 6 0 0 1-7 0Z" />
            <path d="M15 22.500 35 39a4 4 0 0 0 5 0l20-16.500a5 5 0 0 0-4-2H19a5 5 0 0 0-4 2Z" />
          </svg>
          <span>
            <b>Email</b>
            {profile.email}
          </span>
        </a>
        <CopyEmail />
      </div>
      <div className="card-method">
        <a {...newTab}>
          <svg className="tile" aria-hidden="true" viewBox="0 0 75 75">
            <circle cx="19.500" cy="18.500" r="5.500" />
            <path d="M15 28h9v31h-9zM30 28h8.500v4.500C40.500 29 44 27 48.500 27 57 27 61 32 61 41v18h-9V42.500c0-5-1.500-8-5.800-8-4.700 0-7.200 3.200-7.200 8.500v16h-9Z" />
          </svg>
          <span>
            <b>LinkedIn</b>
            Connect professionally
          </span>
          <svg className="leave" aria-hidden="true" viewBox="0 0 24 24">
            <path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M15 4h5v5M20 4l-9 9" />
          </svg>
        </a>
      </div>
      <p>{profile.contact}</p>
    </div>
  )
}
