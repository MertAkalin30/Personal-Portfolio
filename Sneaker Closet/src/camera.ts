export type End = 'shelf' | 'out'
export type Flight = {
  turn: (to: End) => void
  heading: () => End
  contains: (x: number, y: number) => boolean
  cancel: () => void
}

// Photos that have been in the air before.
const drawn = new Set<string>()

// Keep one set of animations for the whole trip. Changing direction slows them
// through zero and plays them the other way, so an interrupted move never jumps.
function fly(
  animations: Animation[],
  subject: HTMLImageElement,
  reverse: boolean,
  done: (at: End) => void,
  cleanup: () => void,
): Flight {
  const lead = animations[0]
  const length = Number(lead.effect!.getComputedTiming().endTime)
  let heading: End = reverse ? 'shelf' : 'out'
  let rate = 1
  let frame = 0
  // The first time, drawing the photo can hold up the screen. Leave the shelf once
  // it is there, so that no part of the trip is lost.
  const picture = subject.className + subject.src
  let waiting = !drawn.has(picture)
  drawn.add(picture)
  if (waiting) {
    for (const animation of animations) animation.pause()
    const since = performance.now()
    let last = since
    let calm = 0
    frame = requestAnimationFrame(function watch(now) {
      calm = now - last < 34 ? calm + 1 : 0
      last = now
      if (calm < 4 && now - since < 900) {
        frame = requestAnimationFrame(watch)
        return
      }
      waiting = false
      for (const animation of animations) animation.play()
    })
  }
  const goal = () => ((heading === 'out') === reverse ? -1 : 1)
  function steer(next: number) {
    rate = next
    for (const animation of animations) animation.playbackRate = next
  }
  lead.onfinish = () => {
    const ended = Number(lead.currentTime) > length / 2
    const at: End = ended === reverse ? 'shelf' : 'out'
    // Ignore an end reached while still slowing down to turn around.
    if (at === heading) done(at)
  }
  return {
    heading: () => heading,
    contains(x, y) {
      const box = subject.getBoundingClientRect()
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
    },
    turn(to) {
      if (to === heading) return
      heading = to
      cancelAnimationFrame(frame)
      if (waiting) {
        done(to)
        return
      }
      let last = performance.now()
      frame = requestAnimationFrame(function ramp(now) {
        const change = Math.max(0, now - last) / 70
        last = now
        const target = goal()
        steer(target > rate ? Math.min(target, rate + change) : Math.max(target, rate - change))
        if (rate !== target) frame = requestAnimationFrame(ramp)
      })
    },
    cancel() {
      cancelAnimationFrame(frame)
      for (const animation of animations) animation.cancel()
      cleanup()
    },
  }
}

// The warm light and the accent light of the compartment a shoe stands in. They
// swell as it lifts off and, played backward, once more as it comes home.
const compartment = (shoe: HTMLElement) => {
  const { slot } = shoe.closest<HTMLElement>('.pedestal')!.dataset
  return Array.from(
    shoe.closest('.recess')!.querySelectorAll<HTMLElement>(`[data-bay="${slot}"] > *`),
  )
}
const swell = (lights: HTMLElement[], timing: KeyframeAnimationOptions) =>
  lights.map((light) => {
    const { opacity } = getComputedStyle(light)
    return light.animate(
      [
        { opacity, easing: 'ease-out' },
        { opacity: 1, offset: 0.24 },
        { opacity: 1, offset: 0.4, easing: 'ease-in-out' },
        { opacity },
      ],
      { ...timing, easing: 'linear' },
    )
  })

// Map the measured shelf photograph onto the same photograph in the carousel.
// Moving the whole room by this transform keeps the shelf attached to the sole.
export function zoomShelf(
  root: HTMLElement,
  index: number,
  reverse: boolean,
  done: (at: End) => void,
): Flight | undefined {
  const room = root.querySelector<HTMLElement>('.showroom')!
  const focus = root.querySelector<HTMLElement>('.showcase')!
  const home = room.querySelector<HTMLImageElement>('[data-index="' + index + '"] .sneaker')!
  const hero = focus.querySelector<HTMLImageElement>('[data-index="' + index + '"] .cutout')!
  const from = home.getBoundingClientRect()
  const to = hero.getBoundingClientRect()
  if (
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !from.width ||
    !to.width ||
    !hero.naturalWidth
  ) {
    done(reverse ? 'shelf' : 'out')
    return
  }
  const scale = to.width / from.width
  const x = to.left - from.left * scale
  const y = to.top - from.top * scale
  const moving = hero.cloneNode() as HTMLImageElement
  moving.className = 'in-flight'
  Object.assign(moving.style, { width: to.width + 'px', left: to.left + 'px', top: to.top + 'px' })
  root.append(moving)
  home.style.visibility = hero.style.visibility = 'hidden'
  const timing: KeyframeAnimationOptions = {
    duration: 580,
    easing: 'cubic-bezier(.4,0,.18,1)',
    fill: 'both',
    direction: reverse ? 'reverse' : 'normal',
  }
  const animations = [
    moving.animate(
      [
        {
          transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${1 / scale})`,
        },
        { transform: 'none' },
      ],
      timing,
    ),
    room.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${x}px,${y}px) scale(${scale})`, opacity: 0 },
      ],
      timing,
    ),
    focus.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], timing),
    ...Array.from(focus.querySelectorAll('.track'), (element) =>
      element.animate(
        [
          { translate: `${-x / scale}px ${-y / scale}px`, scale: String(1 / scale) },
          { translate: '0px 0px', scale: '1' },
        ],
        timing,
      ),
    ),

    ...Array.from(
      focus.querySelectorAll('.display[aria-hidden=true] .cutout, .light, .shelf'),
      (element) =>
        element.animate([{ opacity: 0 }, { opacity: 0, offset: 0.78 }, { opacity: 1 }], timing),
    ),
    ...swell(compartment(home), timing),
  ]
  return fly(animations, moving, reverse, done, () => {
    home.style.visibility = hero.style.visibility = ''
    moving.remove()
  })
}

// A held shoe stays in its lifted hover pose. The flight leaves from there and
// lands there, then releasing it lets the shoe settle back onto the shelf.
export function hold(root: HTMLElement, index: number | null) {
  root.querySelectorAll<HTMLElement>('.pedestal').forEach((pedestal) => {
    pedestal.toggleAttribute('data-held', Number(pedestal.dataset.index) === index)
  })
}

// The room rotates around Y, so both vertical edges stay vertical. Measure
// them in viewport coordinates to include the current camera and hover scale.
function shelfProjection(photo: HTMLImageElement, target: DOMRect) {
  const specimen = photo.closest('.specimen')
  if (!specimen) {
    const rect = photo.getBoundingClientRect()
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      scale: rect.width / target.width,
      perspective: new DOMMatrix(),
    }
  }

  const edge = document.createElement('div')
  edge.style.cssText = 'position:absolute;inset:0 auto 0 0;width:0;pointer-events:none'
  const opposite = edge.cloneNode() as HTMLElement
  opposite.style.left = '100%'
  specimen.append(edge, opposite)
  const left = edge.getBoundingClientRect()
  const right = opposite.getBoundingClientRect()
  edge.remove()
  opposite.remove()

  // Interpolate the projected midpoint using inverse depth. Factor out the
  // uniform zoom so only the cabinet's foreshortening unwinds at lift-off.
  const weight = left.height / (left.height + right.height)
  const scale = (2 * right.height * weight) / target.height
  const dx = right.x - left.x
  const dy = right.top + right.height / 2 - (left.top + left.height / 2)
  const perspective = new DOMMatrix()
  const basis = (4 * weight * (1 - weight)) / (target.width * scale)
  perspective.m11 = dx * basis
  perspective.m12 = dy * basis
  perspective.m14 = (4 * weight - 2) / target.width
  return {
    x: left.x + dx * weight,
    y: left.top + left.height / 2 + dy * weight,
    scale,
    perspective,
  }
}

const smooth = (from: number, to: number, n: number) => {
  const t = Math.max(0, Math.min(1, (n - from) / (to - from)))
  return t * t * t * (t * (6 * t - 15) + 10)
}

export function moveInspection(
  root: HTMLElement,
  index: number,
  reverse: boolean,
  done: (at: End) => void,
  fromCloset = false,
): Flight | undefined {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const exhibit = root.querySelector<HTMLElement>('.exhibit')!
  const source = root.querySelector<HTMLElement>(fromCloset ? '.showroom' : '.showcase')!
  const from = source.querySelector<HTMLImageElement>(
    `[data-index="${index}"] ${fromCloset ? '.sneaker' : '.cutout'}`,
  )!
  const photo = exhibit.querySelector<HTMLImageElement>(`[data-index="${index}"] img`)!
  if (reduced.matches || !photo.naturalWidth || !from.offsetWidth) {
    hold(root, null)
    done(reverse ? 'shelf' : 'out')
    return
  }
  const contact = from.parentElement!.querySelector<HTMLElement>('.contact, .shadow')!
  const lights = fromCloset ? compartment(from) : []
  let lifting: Animation[] = []
  if (fromCloset) {
    hold(root, index)
    // A quick click can catch the hover lift part way. Freeze it for the trip.
    lifting = [from.parentElement!, from, contact, ...lights].flatMap((element) =>
      element.getAnimations(),
    )
    lifting.forEach((animation) => (reverse ? animation.finish() : animation.pause()))
  }

  // FLIP the actual inspection element. Its ancestors stay opaque while
  // the room and exhibition lighting change behind it.
  const pitch = parseFloat(getComputedStyle(photo).rotate) || 0
  photo.style.rotate = 'none'
  const target = photo.getBoundingClientRect()
  photo.style.removeProperty('rotate')
  const start = shelfProjection(from, target)
  const dx = start.x - target.left - target.width / 2
  const dy = start.y - target.top - target.height / 2
  // Raise the sole even when the final platform is lower than the shelf.
  const drop = target.bottom - (start.y + (target.height * start.scale) / 2)
  const lift = Math.min(root.clientHeight * 0.06, from.clientHeight * 0.35)
  const arc = Math.max(0, drop) + 2.2 * lift
  // Turn the toe or heel out of the compartment, away from the nearer side wall.
  const side = start.x < root.clientWidth / 2 ? 1 : -1
  const reach = target.width * 2.2
  const { perspective } = start
  const frames: Keyframe[] = Array.from({ length: 49 }, (_, i) => {
    const t = i / 48
    // Pull straight toward the viewer first, then carry the shoe across.
    const pull = smooth(0, 0.46, t)
    const travel = smooth(0.1, 1, t)
    const swing = smooth(0.04, 0.4, t) * (1 - smooth(0.4, 0.98, t))
    const flat = new DOMMatrix()
    const unwind = 1 - smooth(0, 0.5, t)
    flat.m11 = 1 + (perspective.m11 - 1) * unwind
    flat.m12 = perspective.m12 * unwind
    flat.m14 = perspective.m14 * unwind
    const rest = 1 - travel
    return {
      offset: t,
      translate: `${dx * rest}px ${dy * rest - arc * travel * rest ** 2 - lift * 0.35 * swing}px`,
      scale: String(start.scale * (1 + 0.24 * pull * rest) + (1 - start.scale) * travel),
      rotate: `${pitch * travel - side * 3.2 * swing}deg`,
      transform: `${flat} perspective(${reach}px) rotateY(${side * 20 * swing}deg)`,
    }
  })
  const timing: KeyframeAnimationOptions = {
    duration: 760,
    easing: 'linear',
    fill: 'both',
    direction: reverse ? 'reverse' : 'normal',
  }
  const set = exhibit.querySelector<HTMLElement>('.inspection-set')!
  const caption = exhibit.querySelector<HTMLElement>('.inspection-caption')!
  const shadow = exhibit.querySelector<HTMLElement>('.inspection-shadow')!
  const startLight = getComputedStyle(from).filter
  const endLight = getComputedStyle(photo).filter
  const grounded = getComputedStyle(contact).opacity
  from.style.visibility = 'hidden'
  const animations = [
    photo.animate(frames, timing),
    photo.animate(
      [
        { filter: startLight },
        {
          filter: 'brightness(1.06) contrast(1.04) sepia(.06) drop-shadow(0 20px 18px #10080055)',
          offset: 0.4,
        },
        { filter: endLight },
      ],
      timing,
    ),
    ...swell(lights, timing),
    contact.animate([{ opacity: grounded }, { opacity: 0, offset: 0.34 }, { opacity: 0 }], timing),
    // Fade only. A blur over the whole room cannot keep up on integrated graphics.
    source.animate(
      [
        { opacity: 1, easing: 'ease-in' },
        { opacity: 0.42, offset: 0.46 },
        { opacity: 0, offset: 0.86 },
        { opacity: 0 },
      ],
      timing,
    ),
    set.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1, offset: 0.84 }, { opacity: 1 }],
      timing,
    ),
    shadow.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], timing),
    caption.animate(
      [
        { opacity: 0, translate: '18px 0' },
        { opacity: 0, translate: '18px 0', offset: 0.66, easing: 'ease-out' },
        { opacity: 1, translate: '0 0' },
      ],
      timing,
    ),
  ]
  const flight = fly(animations, photo, reverse, done, () => {
    window.removeEventListener('resize', finish)
    reduced.removeEventListener('change', finish)
    from.style.visibility = ''
    lifting.forEach((animation) => animation.playState === 'paused' && animation.play())
    if (fromCloset) hold(root, null)
  })
  // Measurements are stale after a resize, so go straight to the destination.
  function finish() {
    const at = flight.heading()
    flight.cancel()
    done(at)
  }
  window.addEventListener('resize', finish)
  reduced.addEventListener('change', finish)
  return flight
}
