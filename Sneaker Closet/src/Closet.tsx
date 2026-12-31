import { jerseys, wall } from './profile'
import { collection } from './collection'
import { BoardBadges } from './Badge'
import { Board, Dock, Label } from './Objects'
import { JerseyPicture } from './Roster'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Slots } from './arrange'

type Props = {
  open: (index: number) => void
  enabled: boolean
  selectedJersey?: string
  // What the monitor shows.
  screen: ReactNode
  explore?: () => void
  photos: Record<number, 'loaded' | 'failed'>
  // The pictures outside the first view may load.
  rest: boolean
  slots: Slots
  // Present only while the shelves can be rearranged.
  arrange?: (slots: Slots) => void
}

type Drag = {
  id: number
  index: number
  pedestal: HTMLElement
  x: number
  y: number
  moved: boolean
  before: Slots
  slots: Slots
}

export function Closet({
  open,
  enabled,
  photos,
  rest,
  explore,
  selectedJersey,
  screen,
  slots,
  arrange,
}: Props) {
  const drag = useRef<Drag | null>(null)
  const dragged = useRef(false)
  // Each press of the rug counts up, which starts the bear over. Zero is no bear.
  const [cheer, setCheer] = useState(0)
  useEffect(() => {
    if (!cheer) return
    const leave = setTimeout(() => setCheer(0), 4500)
    return () => clearTimeout(leave)
  }, [cheer])
  if (cheer && !explore) setCheer(0)

  function down(event: PointerEvent<HTMLElement>, index: number) {
    dragged.current = false
    if (!arrange || drag.current || event.pointerType !== 'mouse' || event.button !== 0) return
    drag.current = {
      id: event.pointerId,
      index,
      pedestal: event.currentTarget,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      before: slots,
      slots,
    }
  }
  function move(event: PointerEvent<HTMLElement>) {
    const held = drag.current
    if (!held || !arrange || held.id !== event.pointerId) return
    const dx = event.clientX - held.x
    const dy = event.clientY - held.y
    const { pedestal, index, before } = held
    if (!held.moved) {
      if (Math.hypot(dx, dy) < 6) return
      held.moved = dragged.current = true
      pedestal.setPointerCapture(event.pointerId)
      pedestal.setAttribute('data-dragging', '')
    }
    const width = pedestal.offsetWidth
    const height = pedestal.offsetHeight
    const home = before[index]
    // The nearest compartment is the drop target. Its shoe moves over right away.
    const column = Math.max(0, Math.min(1, Math.round((home % 2) + dx / width)))
    const row = Math.max(0, Math.min(2, Math.round(Math.floor(home / 2) + dy / height)))
    const slot = row * 2 + column
    if (slot !== held.slots[index]) {
      const next = before.map((at) => (at === slot ? home : at))
      next[index] = slot
      held.slots = next
      flushSync(() => arrange(next))
    }
    const specimen = pedestal.querySelector<HTMLElement>('.specimen')!
    const x = dx - (column - (home % 2)) * width
    const y = dy - (row - Math.floor(home / 2)) * height
    specimen.style.translate = `${x}px ${y}px`
  }
  // Without its offset the shoe springs into the compartment it now belongs to.
  function release(keep: boolean) {
    const held = drag.current
    if (!held) return
    drag.current = null
    if (!held.moved) return
    held.pedestal.removeAttribute('data-dragging')
    held.pedestal.querySelector<HTMLElement>('.specimen')!.style.removeProperty('translate')
    if (!keep) arrange?.(held.before)
  }
  const drop = (event: PointerEvent<HTMLElement>) => {
    if (drag.current?.id === event.pointerId) release(event.type === 'pointerup')
  }
  const arranging = !!arrange
  useEffect(() => {
    if (!arranging) return
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !drag.current?.moved) return
      event.stopPropagation()
      release(false)
    }
    // A press that never became a drag can end outside its shoe.
    const lift = () => {
      if (!drag.current?.moved) drag.current = null
    }
    window.addEventListener('keydown', escape, true)
    window.addEventListener('pointerup', lift)
    return () => {
      release(false)
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('pointerup', lift)
    }
  }, [arranging])

  return (
    <div className="showroom">
      <div className="architecture">
        <div className="world">
          <div className="backdrop" aria-hidden="true">
            <div className="wall-light" />
            <div className="panelling" />
            <div className="ceiling" />
            <div className="spill" />
            <div className="cove" />
          </div>
          <div className="corner" aria-hidden="true">
            <div className="ceiling" />
            <div className="cove" />
          </div>
          <div className="ground" aria-hidden="true">
            <div className="bounce" />
            <div className="spill" />
            <div className="ground-shadow" />
            <div className="rug" />
            <div className="mirror">
              {collection.slice(-2).map((s) => (
                <span key={s.photo} style={{ backgroundImage: 'url(' + s.photo + ')' }} />
              ))}
            </div>
          </div>
          <div className="case-side" aria-hidden="true" />
          <div className="case-top" aria-hidden="true" />
          <div
            className="gallery"
            inert={!explore}
            style={{ '--frames': wall.length } as CSSProperties}
          >
            {/* The rest of the collection hangs further along the same wall and
                appears once the gallery is open. */}
            {[...wall, ...jerseys.filter((jersey) => !jersey.onWall)].map((jersey) => {
              const { name, id, number, light, onWall } = jersey
              return (
                <div
                  className={
                    'mount' + (onWall ? '' : ' extra') + (selectedJersey === id ? ' selected' : '')
                  }
                  key={id}
                  data-jersey={id}
                  style={
                    {
                      '--light': light,
                      '--from-wall': jerseys.length - wall.length - jerseys.indexOf(jersey),
                    } as CSSProperties
                  }
                >
                  <i />
                  <div className="tint" />
                  <div className="jersey">
                    <JerseyPicture jersey={jersey} alt={name} ready={onWall || rest} />
                  </div>
                  {onWall && (
                    <a
                      className="object-link story"
                      href={'#about/' + id}
                      aria-label={name + ' ' + number + ' — View jersey'}
                    >
                      <Label>View jersey</Label>
                    </a>
                  )}
                </div>
              )
            })}
          </div>
          <div className="landscape" inert={!explore}>
            <i />
            <i />
            <div className="print">
              <img
                src="/studio/alps.webp"
                alt="A snowy lake in the Swiss Alps at dusk"
                draggable={false}
              />
            </div>
            <a
              className="object-link vista"
              href="#nature"
              aria-label="Swiss Alps — Nature & Travel"
            >
              <Label>Nature &amp; Travel</Label>
            </a>
          </div>
          <div className="basket" inert={!explore}>
            <img src="/studio/basket.webp" width="1400" height="643" alt="" draggable={false} />
            {explore && (
              <a className="object-link balls" href="#sports" aria-label="Sports">
                <Label>Sports</Label>
              </a>
            )}
          </div>
          {/* The floor runs on past the camera, where a browser cannot tell what
              was pressed, so the rug is pressed through a plane of its own. */}
          {explore && (
            <button
              className="rug-press"
              aria-label="UCLA rug — Go Bruins!"
              onClick={() => setCheer((count) => count + 1)}
            />
          )}
          <div className="bruin" role="status">
            {cheer > 0 && (
              <div className="cheer" key={cheer}>
                <img src="/studio/bear.webp" alt="A plush bear waving" draggable={false} />
                <img className="paw" src="/studio/bear-arm.webp" alt="" draggable={false} />
                <span>Go Bruins!</span>
              </div>
            )}
          </div>
          <div className="workspace">
            <div className="desk" />
            <div className="fascia" />
            <Board inert={!explore} />
            <BoardBadges inert={!explore} />
            <Dock inert={!explore} />
            <div className="monitor">
              <div className="monitor-panel">
                {screen}
                {/* Asleep until someone comes near. */}
                <div className="monitor-veil" />
              </div>
              <div className="monitor-stem" />
              <div className="monitor-foot" />
              {explore && (
                <a className="object-link monitor-link" href="#projects" aria-label="Projects">
                  <Label>Projects</Label>
                </a>
              )}
            </div>
          </div>
          <div className="cabinet" data-wide={!!explore}>
            <div className="casework" aria-hidden="true" />
            <div className="recess" inert={!enabled}>
              {/* The lights stay with the compartments. Their color comes from the
                  shoe that stands there. */}
              <div className="bays" aria-hidden="true">
                {collection.map((_, slot) => {
                  const { accent } = collection[slots.indexOf(slot)]
                  return (
                    <div
                      className="bay"
                      key={slot}
                      data-bay={slot}
                      style={{ '--glow': accent } as CSSProperties}
                    >
                      <div className="spot" />
                      <div className="glow" />
                    </div>
                  )
                })}
              </div>
              <div className="tiers">
                {[0, 1, 2].map((row) => (
                  <div className="tier" key={row}>
                    {collection
                      .slice(row * 2, row * 2 + 2)
                      .map(({ photo, name, colorway, shadowOffset }, side) => {
                        const i = row * 2 + side
                        return (
                          <button
                            className="pedestal"
                            key={photo}
                            data-index={i}
                            data-slot={slots[i]}
                            data-row={Math.floor(slots[i] / 2)}
                            style={{
                              translate: `${((slots[i] % 2) - side) * 100}% ${(Math.floor(slots[i] / 2) - row) * 100}%`,
                            }}
                            onPointerDown={(event) => down(event, i)}
                            onPointerMove={move}
                            onPointerUp={drop}
                            onPointerCancel={drop}
                            onLostPointerCapture={drop}
                            disabled={photos[i] !== 'loaded'}
                            aria-label={name + ' ' + colorway}
                            onClick={() => {
                              // The click that ends a drag is not a selection.
                              if (dragged.current) dragged.current = false
                              else open(i)
                            }}
                          >
                            <span
                              className="specimen"
                              style={{ '--photo': 'url(' + photo + ')' } as CSSProperties}
                            >
                              <span
                                className="contact"
                                style={{ left: 50 + (shadowOffset ?? 0) + '%' }}
                              />
                              <img
                                src={photo}
                                draggable={false}
                                alt=""
                                className="sneaker"
                                data-state={photos[i]}
                              />
                              <span className="plaque">
                                {photos[i] === 'failed' ? 'Photo unavailable' : name}
                              </span>
                            </span>
                          </button>
                        )
                      })}
                  </div>
                ))}
              </div>
            </div>
            {explore && (
              <>
                <button className="explore" aria-label="Explore closet" onClick={explore} />
                <span className="cabinet-label" aria-hidden="true">
                  Sneaker Closet
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
