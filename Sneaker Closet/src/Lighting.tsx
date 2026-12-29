import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import './lighting.css'

const colors = {
  Blue: '#3977ff',
  Red: '#fa4242',
  Purple: '#a969ff',
  Green: '#37d78a',
  Pink: '#ff68ac',
  Orange: '#ff8b38',
}
type Settings = { color: keyof typeof colors | null; level: number; on: boolean }
const defaults: Settings = { color: null, level: 65, on: true }
const storageKey = 'closet-lighting'

function savedLighting(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (
      s &&
      (s.color === null || Object.hasOwn(colors, s.color)) &&
      typeof s.on === 'boolean' &&
      Number.isInteger(s.level) &&
      s.level >= 0 &&
      s.level <= 100
    )
      return s
  } catch {}
  return defaults
}

// Cross-fade the colored light on the wall and floor. A color that is still
// fading out can be picked again and carries on from where it is.
function wash(room: HTMLElement, hue: string | null) {
  room.querySelectorAll<HTMLElement>('.spill').forEach((surface) => {
    const layers = Array.from(surface.children) as HTMLElement[]
    let next = layers.find((layer) => layer.dataset.hue === hue)
    if (hue && !next) {
      next = document.createElement('span')
      next.dataset.hue = next.style.color = hue
      next.addEventListener('transitionend', ({ currentTarget }) => {
        const layer = currentTarget as HTMLElement
        if (!layer.hasAttribute('data-shown')) layer.remove()
      })
      surface.append(next)
      next.getBoundingClientRect()
    }
    for (const layer of new Set([...layers, ...(next ? [next] : [])]))
      layer.toggleAttribute('data-shown', layer === next)
  })
}

export function Lighting({ visible }: { visible: boolean }) {
  const [settings, set] = useState(savedLighting)
  const [open, show] = useState(false)
  const remote = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const power = useRef<HTMLButtonElement>(null)
  const hue = settings.color && colors[settings.color]
  useLayoutEffect(() => {
    const room = remote.current!.parentElement!
    room.style.setProperty('--accent', hue || 'var(--default-accent, #316dff)')
    room.style.setProperty('--trim', hue || '#ffc173')
    room.style.setProperty('--level', String(settings.on ? settings.level / 100 : 0))
    room.toggleAttribute('data-custom', !!hue)
    wash(room, hue)
    try {
      localStorage.setItem(storageKey, JSON.stringify(settings))
    } catch {}
  }, [settings])
  useEffect(() => {
    if (!visible) show(false)
    if (!open || !visible) return
    power.current?.focus({ preventScroll: true })
    function outside(e: Event) {
      if (!remote.current?.contains(e.target as Node)) show(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      e.preventDefault()
      show(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape, true)
    }
  }, [open, visible])

  return (
    <div className="remote" ref={remote} hidden={!visible}>
      <button
        className="bulb"
        data-on={settings.on && settings.level > 0}
        ref={trigger}
        aria-label="Room lighting"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path
            className="glass"
            d="M9 17c0-3-3-3-3-7a6 6 0 0 1 12 0c0 4-3 4-3 7H9Zm1 3h4m-3 2h2"
          />
          <path className="rays" d="M2 10h1m18 0h1M4 3l1 1m14 0 1-1" />
        </svg>
      </button>
      {open && (
        <section className="light-panel" aria-label="Room lighting controls">
          <div className="setting">
            <strong>Room lighting</strong>
            <button
              className="power"
              ref={power}
              role="switch"
              aria-label="Ambient LEDs"
              aria-checked={settings.on}
              onClick={() => set({ ...settings, on: !settings.on })}
            >
              <i />
            </button>
          </div>
          <div
            className="swatches"
            style={
              {
                '--pick': settings.color ? Object.keys(colors).indexOf(settings.color) : undefined,
                '--pick-color': hue || undefined,
              } as CSSProperties
            }
          >
            <span className="pick" data-shown={!!hue} aria-hidden="true" />
            {(Object.keys(colors) as (keyof typeof colors)[]).map((color) => (
              <button
                key={color}
                aria-label={color}
                title={color}
                aria-pressed={settings.color === color}
                onClick={() => set({ ...settings, color, on: true })}
              >
                <i style={{ background: colors[color] }} />
              </button>
            ))}
          </div>
          <label className="setting" htmlFor="brightness">
            Brightness <span>{settings.level}%</span>
          </label>
          <input
            id="brightness"
            type="range"
            min="0"
            max="100"
            value={settings.level}
            onChange={(e) => set({ ...settings, level: e.target.valueAsNumber })}
          />
          <button className="restore" onClick={() => set(defaults)}>
            Restore Default
          </button>
        </section>
      )}
    </div>
  )
}
