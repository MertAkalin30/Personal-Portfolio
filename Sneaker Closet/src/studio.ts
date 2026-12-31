import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react'

import type { Page } from './profile'

type Pose = { x: number; y: number; z: number; yaw: number }
function interpolate(from: Pose, to: Pose, amount: number): Pose {
  const mix = (key: keyof Pose) => from[key] + (to[key] - from[key]) * amount
  return { x: mix('x'), y: mix('y'), z: mix('z'), yaw: mix('yaw') }
}

const headerSpace = (height: number) => Math.max(56, Math.min(height * 0.09, 110))
// How much larger the screen or the photograph appears once the camera is at it.
// The photograph stays in its frame. The screen fills the view, so its frame is
// in sight all the way there and leaves at the last moment.
function closeUp(panel: HTMLElement, width: number, height: number) {
  // The basket leaves room beneath it for what is said about it.
  if (panel.matches('.basket'))
    return Math.min((width * 0.6) / panel.offsetWidth, (height * 0.5) / panel.offsetHeight)
  if (panel.matches('.monitor-panel'))
    return 1.012 * Math.max(width / panel.offsetWidth, height / panel.offsetHeight)
  return Math.min(
    (width * 0.965) / panel.offsetWidth,
    (height * 0.97 - headerSpace(height)) / panel.offsetHeight,
  )
}

// Project the chosen room feature to the open space left of the text.
// Read untransformed layout only on resize. All frames share the same lens.
function frameObject(
  world: HTMLElement,
  page: Page,
  jersey: string | undefined,
  width: number,
  height: number,
  lens: number,
): Pose | null {
  // The resume and phone come to the viewer, so the camera stays further back.
  const small = page === 'resume' || page === 'contact'
  if (page === 'projects' || page === 'nature' || page === 'sports') {
    // Straight in front of it.
    const panel = world.querySelector<HTMLElement>(
      page === 'nature' ? '.landscape' : page === 'sports' ? '.basket' : '.monitor-panel',
    )!
    if (!panel.offsetWidth) return null
    // Up close, the rounding of offsetLeft would show as several pixels.
    const exact = (part: HTMLElement, side: 'left' | 'top' | 'width' | 'height', whole: number) => {
      const size = parseFloat(getComputedStyle(part)[side])
      return Math.abs(size - whole) < 1 ? size : whole
    }
    let x = exact(panel, 'width', panel.offsetWidth) / 2 - width / 2
    let y = exact(panel, 'height', panel.offsetHeight) / 2 - height / 2
    for (let part = panel; part !== world; part = part.offsetParent as HTMLElement) {
      x += exact(part, 'left', part.offsetLeft)
      y += exact(part, 'top', part.offsetTop)
    }
    const zoom = closeUp(panel, width, height)
    const above =
      page === 'nature' ? headerSpace(height) - height * 0.03 : page === 'sports' ? -height * 0.2 : 0
    // How far in front of the wall it stands, in hundredths of the width.
    const out = page === 'sports' ? 0.02 : 0.01
    return {
      x: -x,
      y: -y + above / 2 / zoom,
      z: lens * (1 - 1 / zoom) - width * out,
      yaw: 0,
    }
  }
  const desk = small
  const object = world.querySelector<HTMLElement>(
    jersey
      ? '[data-jersey="' + jersey + '"]'
      : page === 'resume'
        ? '.board'
        : page === 'contact'
          ? '.dock'
          : '.gallery',
  )!
  const parent = object.offsetParent as HTMLElement
  const x =
    object.offsetLeft +
    object.offsetWidth / 2 -
    width / 2 +
    (desk || jersey ? parent.offsetLeft : 0)
  const y =
    object.offsetTop +
    object.offsetHeight / 2 -
    height / 2 +
    (desk || jersey ? parent.offsetTop : 0)
  if (width <= height) {
    // Upright screens show the frame in the middle, above the text.
    const { m41, m43 } = new DOMMatrix(getComputedStyle(parent).transform)
    const zoom = Math.min((width * 0.62) / object.offsetWidth, (height * 0.4) / object.offsetHeight)
    return { x: -x - m41, y: -y - (height * 0.17) / zoom, z: lens * (1 - 1 / zoom) - m43, yaw: 0 }
  }
  const depth = width >= 960 && height >= 540 ? 0 : Math.min(width * 0.1, height * 0.16)
  const z = desk ? width * 0.01 : width * 0.02 - depth
  const yaw = jersey ? 2 : small ? 5 : 7
  const angle = (yaw * Math.PI) / 180
  const zoom = small
    ? 1.9
    : Math.min(
        (width * (jersey ? 0.29 : 0.46)) / object.offsetWidth,
        (height * 0.62) / object.offsetHeight,
      )
  return {
    x: (-width * 0.225) / zoom - Math.cos(angle) * x - Math.sin(angle) * z,
    y: -y,
    z: lens * (1 - 1 / zoom) + Math.sin(angle) * x - Math.cos(angle) * z,
    yaw,
  }
}

// On desktop the whole wall fits the screen: jerseys on the left, the room's
// corner on the right. Solve for the distance and offset that place both edges.
const wideYaw = 12
const landscapeView = { distance: 1.17, shift: 0.294, yaw: 20 }
const portraitView = { distance: 0.77, shift: 0, yaw: 10 }
function frameRoom(world: HTMLElement, width: number, height: number, lens: number) {
  if (width < 960 || height < 540 || width <= height) return null
  const gallery = world.querySelector<HTMLElement>('.gallery')!
  const corner = world.querySelector<HTMLElement>('.corner')!
  const near = gallery.offsetLeft - width / 2
  const far = corner.offsetLeft - width / 2
  const cos = Math.cos((wideYaw * Math.PI) / 180) * lens
  const sin = Math.sin((wideYaw * Math.PI) / 180)
  const left = -0.445 * width
  const right = 0.452 * width
  const reach = (cos * (far - near) + sin * (left * near - right * far)) / (right - left)
  return {
    distance: reach / lens - 1,
    shift: (right * (reach + sin * far) - cos * far) / lens / width,
    yaw: wideYaw,
  }
}

// The entrance, in milliseconds: the lights are up after the first, and the
// phone rings at the second.
const lights = 1400
const ring = 800

export type Scene =
  'intro' | 'studio' | 'approach' | 'depart' | 'closet' | 'enter' | 'browse' | 'leave'
// On a long zoom, close the distance by an equal share each moment. At a constant
// speed the picture would creep at first and rush at the end.
function dolly(from: Pose, to: Pose, lens: number, amount: number) {
  const [start, end] = [lens - from.z, lens - to.z]
  if (start <= 0 || end <= 0 || Math.max(start / end, end / start) < 2) return amount
  return (start - start * (end / start) ** amount) / (start - end)
}
const ease = (n: number) => {
  const t = Math.max(0, Math.min(n, 1))
  return t * t * (3 - 2 * t)
}

// The cabinet face is at z = 0. Moving the camera rig changes the projected
// distance between the jersey gallery, cabinet and back wall.
export function useStudio(
  root: RefObject<HTMLElement | null>,
  scene: Scene,
  ready: boolean,
  setScene: (s: Scene) => void,
  page: Page | null,
  jersey?: string,
) {
  const revealed = useRef(0)
  const camera = useRef<{
    pose: Pose
    page: Page | null
    scene: Scene
    jersey?: string
    room: number
    settled: boolean
    // Progress along the plain approach path, when the camera is on it.
    path: number | null
  } | null>(null)
  useLayoutEffect(() => {
    // Continue an unfinished reveal if the cabinet is selected early.
    const startReveal = revealed.current
    const stage = root.current!
    const world = stage.querySelector<HTMLElement>('.world')!
    const shades = Array.from(stage.querySelectorAll<HTMLElement>('.curtain > span'))
    let shownRoom = ''
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const intro = scene === 'intro'
    const travel = scene === 'approach' || scene === 'depart'
    const start = camera.current
    // Skipping the entrance glides on to the room from where the camera is.
    const skipped = scene === 'studio' && start?.scene === 'intro' && !start.settled
    const moving = start && (page !== start.page || jersey !== start.jersey || skipped)
    // Into or out of the monitor or the landscape.
    const close =
      moving && !travel && [page, start.page].some((at) => at === 'projects' || at === 'nature' || at === 'sports')
    const sidestep = moving && page === 'about' && start.page === page && jersey && start.jersey
    const duration = intro ? 2100 : skipped ? 450 : close ? 1250 : moving ? 980 : 1750
    // Turning around mid-walk retraces the same path from the same point. The
    // pace eases through zero instead of flipping.
    const turned =
      !moving && travel && start !== null && start.scene !== scene && start.path !== null
        ? scene === 'approach'
          ? start.scene === 'depart' && start.path
          : start.scene === 'approach' && 1 - start.path
        : false
    const detour =
      !moving && scene === 'depart' && start?.scene === 'approach' && start.path === null
    let pace = turned === false ? 1 : -1
    let view: ReturnType<typeof frameRoom> = null
    let target: Pose | null = null
    let width = 0,
      height = 0,
      lens = 0,
      // Leave a last step to take, so that a full turnaround still arrives.
      elapsed = turned === false ? 0 : Math.min(turned * duration, duration - 1),
      previous = 0,
      usual = 0,
      // The entrance waits in the dark until the room draws smoothly.
      waited = intro ? 0 : Infinity,
      calm = 0,
      frame = 0
    function draw() {
      const portrait = width <= height
      const t = Math.min(1, elapsed / duration)
      const reveal = intro
        ? Math.min(1, elapsed / lights)
        : scene === 'approach' || moving
          ? startReveal + (1 - startReveal) * ease(t * 1.6)
          : 1
      revealed.current = reveal
      const wide =
        scene === 'studio' || intro
          ? 1
          : scene === 'approach'
            ? 1 - ease(t)
            : scene === 'depart'
              ? ease(t)
              : 0
      const drift = 1 - ease(reveal)
      const frame = view ?? (portrait ? portraitView : landscapeView)
      const distance = frame.distance + drift * 0.09
      const shift = frame.shift - drift * 0.018
      // A slight arc brings the closet into focus.
      const x = width * (shift * wide + 0.023 * Math.sin(Math.PI * wide))
      const yaw = frame.yaw * wide + drift * 1.5
      const room = { x, y: height * (view ? 0.095 : 0.034) * wide, z: -lens * distance * wide, yaw }
      const end = target || (moving && travel ? { x: 0, y: 0, z: 0, yaw: 0 } : room)
      // A second click during the return carries forward the actual camera position.
      const interrupted =
        start?.scene === 'studio' &&
        scene === 'approach' &&
        !moving &&
        start.path === null &&
        Math.abs(start.pose.z + distance * lens) > 1
      const pose = interrupted
        ? interpolate(start.pose, end, ease(t * 2))
        : detour
          ? interpolate(start.pose, end, ease(t))
          : moving && !reduced.matches
            ? interpolate(
                start.pose,
                end,
                dolly(start.pose, end, lens, start.settled ? ease(t) : 1 - (1 - t) ** 3),
              )
            : end
      if (sidestep && !reduced.matches) {
        // Step back a little and look along the wall on the way to the next frame.
        const swing = Math.sin(Math.PI * t) ** 2
        pose.z -= lens * 0.045 * swing
        pose.yaw += Math.sign(end.x - start.pose.x) * 2.4 * swing
      }
      const visible = detour ? start.room + (1 - start.room) * ease(t) : ease(wide * 2)
      const plain = travel && !interrupted && !detour && !(moving && !reduced.matches)
      camera.current = {
        pose,
        page,
        scene,
        jersey,
        room: visible,
        settled: t >= 1 || !(travel || moving || intro),
        path: plain ? (scene === 'approach' ? t : 1 - t) : null,
      }
      world.style.transform = `translate3d(${pose.x}px,${pose.y}px,${pose.z}px) rotateY(${pose.yaw}deg)`
      if (String(visible) !== shownRoom) {
        shownRoom = String(visible)
        world.style.setProperty('--room', shownRoom)
      }
      // The room is always lit. Dark layers in front of it lift one lamp after
      // another, because dimming the room itself would repaint all of it.
      shades.forEach((shade, i) => {
        const from = [0, 0.12, 0.27, 0.42][i]
        // Never quite solid, so that the browser prepares the room behind it.
        shade.style.opacity = String(
          0.999 * (1 - ease((reveal - from) / [0.4, 0.42, 0.42, 0.46][i])),
        )
      })
      if (shades.length) {
        stage.toggleAttribute('data-lit', reveal > 0.5)
        stage.toggleAttribute('data-ringing', !intro || elapsed >= ring)
      }
    }
    function resize() {
      width = stage.clientWidth
      height = stage.clientHeight
      lens = Math.max(width * 1.02, height * 0.86)
      world.parentElement!.style.perspective = lens + 'px'
      world.style.setProperty('--lens', lens + 'px')
      view = frameRoom(world, width, height, lens)
      const panel = world.querySelector<HTMLElement>('.monitor-panel')!
      if (panel.offsetWidth)
        panel.style.setProperty('--zoom', String(closeUp(panel, width, height)))
      const shown = page && (width > height || jersey)
      target = shown ? frameObject(world, page, jersey, width, height, lens) : null
      draw()
    }
    function tick(now: number) {
      if (document.hidden) return
      if (previous) {
        // After a sudden stall, carry on from here instead of skipping ahead. A
        // computer that is slow on every frame still moves in real time.
        const gap = now - previous
        if (waited < 1500 && calm < 5) {
          waited += gap
          calm = gap < 40 ? calm + 1 : 0
          previous = now
          frame = requestAnimationFrame(tick)
          return
        }
        const passed = intro ? Math.min(gap, 200) : Math.min(gap, Math.max(64, usual * 2), 400)
        usual = gap
        pace = Math.min(1, pace + passed / 110)
        elapsed = Math.max(0, elapsed + passed * pace)
      }
      previous = now
      if (reduced.matches) elapsed = duration
      draw()
      if (elapsed < duration) frame = requestAnimationFrame(tick)
      else setScene(scene === 'approach' ? 'closet' : 'studio')
    }
    function resume() {
      cancelAnimationFrame(frame)
      previous = 0
      if (!document.hidden && elapsed < duration && (travel || moving || (intro && ready)))
        frame = requestAnimationFrame(tick)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(stage)
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [scene, ready, root, setScene, page, jersey])
  // The next move starts from where a drag left the wall, already under way.
  return useCallback((pull: number) => {
    const { current } = camera
    if (!current || !pull) return
    const { pose } = current
    camera.current = { ...current, pose: { ...pose, x: pose.x + pull }, settled: false }
  }, [])
}
