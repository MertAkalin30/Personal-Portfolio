import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

// Each section is independent. Run all of them in turn, or name one. To run
// several side by side, share one server through VERIFY_URL.
const sections = [
  'about',
  'entrance',
  'journal',
  'gallery',
  'monitor',
  'showcase',
  'websites',
  'badges',
  'desktop',
  'phone',
  'flick',
  'motion',
  'objects',
  'navigation',
  'shelves',
]
const only = process.argv[2]
if (only && !sections.includes(only)) throw Error('Sections: ' + sections.join(', '))
const run = (name) => !only || only === name
const server = process.env.VERIFY_URL
  ? null
  : await createServer({
      cacheDir: 'node_modules/.vite-tests',
      // Finding a dependency late would reload the page in the middle of a test.
      optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client'] },
      server: { host: '127.0.0.1', port: 5190 },
    })
await server?.listen()
const url = process.env.VERIFY_URL || server.resolvedUrls.local[0]
// Use the graphics card like a visible browser does. Software rendering is too
// slow to judge motion.
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'].concat(
    process.platform === 'win32' ? '--use-angle=d3d11' : [],
  ),
})
const errors = []
let latest = null
const ids = ['luka', 'freak-inspect', 'bred', 'royal-inspect', 'ko', 'mocha-inspect']
const state = (p, m) => p.locator('[data-mode="' + m + '"]').waitFor()
const snap = (p, label) => p.screenshot({ path: '.review/collection/' + label + '.png' })
const active = (p) => p.locator('.display[aria-hidden=false] img')
const inspected = (p) => p.locator('.inspection-slide[data-active=true] .inspection-photo')
const inspectReady = (p) => p.locator('.exhibit:not([inert])').waitFor()
const shoe = (p, i) => p.locator('.pedestal').nth(i)
// The opening can take a while on a busy computer.
const arrived = (p) => p.locator('main[data-scene="studio"]').waitFor({ timeout: 25000 })
const scene = (p, s) => p.locator('main[data-scene="' + s + '"]').waitFor()
async function select(p, i) {
  await shoe(p, i).click()
  await scene(p, 'browse')
  await settled(p, i)
}
const dot = (p, i) => p.locator('.dots button').nth(i)
const button = (p, name) => p.getByRole('button', { name, exact: true })
async function open(options) {
  const p = await browser.newPage(options)
  latest = p
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await p.goto(url, { timeout: 30000 })
  await p.locator('.ready').waitFor({ timeout: 30000 })
  const photos = await p.evaluate(async () =>
    Promise.all(
      [...document.querySelectorAll('.sneaker')].map(async (img) => {
        await img.decode()
        return [img.getAttribute('src'), img.naturalWidth, img.naturalHeight]
      }),
    ),
  )
  assert.deepEqual(
    photos.map(([src]) => src),
    ids.map((id) => '/photos/' + id + '.webp'),
  )
  assert(photos.every(([, w, h]) => w >= 1000 && h > 450))
  return p
}
async function settled(p, i) {
  await p
    .locator('.track[data-settled] .display[data-index="' + i + '"][aria-hidden=false]')
    .waitFor({ state: 'attached' })
  await state(p, 'shelf')
  assert.equal(await dot(p, i).getAttribute('aria-current'), 'true')
  assert.match(await p.locator('.eyebrow').innerText(), new RegExp('0' + (i + 1) + ' / 06'))
  await active(p).evaluate((el) => Promise.allSettled(el.getAnimations().map((a) => a.finished)))
  await p.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
  const bb = await active(p).boundingBox()
  assert(Math.abs(bb.x + bb.width / 2 - p.viewportSize().width / 2) < 10, JSON.stringify(bb))
}
async function layout(p) {
  const bad = await p.evaluate(() => {
    const controls = [
      ...document.querySelectorAll('button,h1,.palette,.display[aria-hidden=false] img'),
    ]
    return (
      controls
        // The monitor, the journal and the message are put away with the room.
        .filter((n) => !n.closest('.computer[inert], .journal[inert], .welcome[inert]'))
        .filter((n) => {
          const r = n.getBoundingClientRect()
          return (
            r.left < 0 || r.top < 0 || r.right > innerWidth + 0.1 || r.bottom > innerHeight + 0.1
          )
        })
        .map((n) => n.textContent || n.ariaLabel)
    )
  })
  assert.deepEqual(bad, [], 'Offscreen controls')
}
async function desktop() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await arrived(p)
  await p.waitForTimeout(520)
  const wide = await p.locator('.cabinet').boundingBox()
  // The cabinet keeps to the right third. The photograph and basket share the wall.
  assert(wide.width > 220 && wide.width < 290 && wide.x > 1440 * 0.7, JSON.stringify(wide))
  const print = await p.locator('.landscape').boundingBox()
  const frames = await p.locator('.mount:not(.extra)').last().boundingBox()
  const balls = await p.locator('.basket').boundingBox()
  assert(frames.x + frames.width < print.x && print.x + print.width < wide.x)
  const rug = await p.locator('.rug').boundingBox()
  assert(rug.width > 600 && rug.y + rug.height < 900, JSON.stringify(rug))
  assert(balls.y > print.y + print.height && balls.x + balls.width < wide.x)
  await shoe(p, 0).locator('.sneaker').click()
  await inspectReady(p)
  await p.keyboard.press('Escape')
  await scene(p, 'studio')
  await snap(p, 'wide')
  const led = () =>
    p.locator('.backdrop .cove').evaluate((el) => {
      const light = getComputedStyle(el)
      return [light.backgroundColor, light.opacity]
    })
  const defaults = await led()
  await p.click('.bulb')
  await p.click('[aria-label=Purple]')
  await p.waitForTimeout(810)
  assert.notEqual((await led())[0], defaults[0])
  await p.locator('#brightness').press('End')
  await p.waitForFunction(
    (before) => +getComputedStyle(document.querySelector('.backdrop .cove')).opacity > before,
    Number(defaults[1]),
    { timeout: 3000 },
  )
  await p.click('.power')
  await p.waitForFunction(
    () => getComputedStyle(document.querySelector('.backdrop .cove')).opacity === '0',
  )
  assert.equal((await led())[1], '0')
  await p.click('.restore')
  await p.keyboard.press('Escape')
  await p.waitForTimeout(810)
  assert.deepEqual(await led(), defaults)
  await p.click('.brand')
  await p.waitForSelector('.desk-profile[data-current]')
  await p.keyboard.press('Escape')
  await p.waitForSelector('.brand:focus')
  await p.locator('.story').first().click()
  await p.waitForSelector('main[data-page=about]')
  await p.click('.back')
  await p.click('.monitor')
  await p.waitForSelector('main[data-page=projects]')
  await p.waitForTimeout(1150)
  assert((await p.locator('.monitor').boundingBox()).width > 450)
  await snap(p, 'portfolio-projects')
  for (const page of ['resume', 'contact']) {
    await p.click('nav a[href="#' + page + '"]')
    await p.waitForSelector('main[data-page=' + page + ']')
    assert(await p.locator('#page-title').evaluate((el) => document.activeElement === el))
  }
  await p.click('.back')
  await p.waitForTimeout(1100)
  console.log('LED controls, portfolio navigation, room objects and focus passed.')
  await button(p, 'Explore closet').click()
  await scene(p, 'approach')
  await p.waitForTimeout(760)
  await snap(p, 'approach')
  await scene(p, 'closet')
  const close = await p.locator('.cabinet').boundingBox()
  assert(close.width > 2 * wide.width)
  assert(Math.abs(close.x + close.width / 2 - 720) < 1)
  await snap(p, 'closet')
  await shoe(p, 0).hover()
  await p.waitForTimeout(300)
  assert.equal(
    await shoe(p, 0)
      .locator('.plaque')
      .evaluate((el) => getComputedStyle(el).opacity),
    '1',
  )
  // Only the compartment of that shoe lights up, in the shoe's own color.
  const lights = () =>
    p
      .locator('.bay')
      .evaluateAll((all) =>
        all.map((bay) => [...bay.children].map((el) => Number(getComputedStyle(el).opacity))),
      )
  await p.waitForTimeout(400)
  const [lit, ...idle] = await lights()
  assert(lit[0] > 0.6 && lit[1] > 0.8 && lit[1] < 0.9, 'Lit ' + lit)
  assert(
    idle.every(([spot, glow]) => spot === 0 && glow > 0.2 && glow < 0.4),
    'Idle ' + idle,
  )
  const glows = await p
    .locator('.glow')
    .evaluateAll((all) => all.map((el) => getComputedStyle(el).backgroundColor))
  assert.equal(new Set(glows).size, 6)
  // The light swells while the shoe leaves and while it comes back.
  const peak = () =>
    p.evaluate(async () => {
      const spot = document.querySelector('[data-bay="0"] .spot')
      let most = 0
      const end = performance.now() + 700
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame)
        most = Math.max(most, Number(getComputedStyle(spot).opacity))
      }
      return most
    })
  let swell = peak()
  await shoe(p, 0).click()
  assert((await swell) > 0.95, 'Light on the way out')
  await inspectReady(p)
  swell = peak()
  await p.keyboard.press('Escape')
  assert((await swell) > 0.95, 'Light on the way back')
  await scene(p, 'closet')
  await p.mouse.move(720, 20)
  // The shoe has the focus again, which lights it as well.
  await p.evaluate(() => document.activeElement.blur())
  await p.waitForTimeout(600)
  assert(
    (await lights()).every(([spot]) => spot === 0),
    'Lights left on',
  )
  for (let i = 5; i >= 0; i--) {
    await shoe(p, i).click()
    await inspectReady(p)
    assert.equal(
      await inspected(p).evaluate((img) => img.closest('.inspection-slide').dataset.index),
      String(i),
    )
    await p.keyboard.press('Escape')
    await scene(p, 'closet')
    await p.waitForTimeout(65)
    assert(await shoe(p, i).evaluate((el) => document.activeElement === el))
  }
  await p.click('.browse-collection')
  await scene(p, 'browse')
  await settled(p, 0)
  const shelf = await p.locator('.shelf').boundingBox()
  const lamp = await p.locator('.light').boundingBox()
  await snap(p, 'luka')
  await p.mouse.move(780, 420)
  await p.mouse.down()
  await p.mouse.move(470, 421, { steps: 10 })
  await p.waitForTimeout(60)
  assert((await active(p).boundingBox()).x < 150)
  await snap(p, 'drag')
  await p.mouse.up()
  await settled(p, 1)
  for (let i = 1; i < 6; i++) {
    if (i > 1) await dot(p, i).click()
    await settled(p, i)
    await layout(p)
    await snap(p, ids[i])
    assert.deepEqual(await p.locator('.shelf').boundingBox(), shelf)
    assert.deepEqual(await p.locator('.light').boundingBox(), lamp)
  }
  await p.keyboard.press('ArrowRight')
  await settled(p, 0)
  await button(p, 'Previous sneaker').click()
  await settled(p, 5)
  await button(p, 'Next sneaker').click()
  await settled(p, 0)
  for (let i = 0; i < 8; i++) await p.keyboard.press('ArrowRight')
  await settled(p, 2)
  await p.keyboard.press('ArrowLeft')
  await settled(p, 1)
  await p.mouse.click(1340, 475)
  await settled(p, 2)
  await active(p).click()
  await state(p, 'focus')
  await inspectReady(p)
  await snap(p, 'focus')
  assert.equal(await p.locator('.showcase').evaluate((el) => getComputedStyle(el).opacity), '0')
  await p.locator('.alcove').evaluate((img) => img.decode())
  const caption = await p.locator('.inspection-caption').boundingBox()
  for (const index of [2, 3, 4, 5, 0, 1]) {
    if (index !== 2) await button(p, 'Next sneaker').click()
    const image = inspected(p)
    assert.equal(await image.getAttribute('src'), '/photos/' + ids[index] + '.webp')
    assert(await image.evaluate((el) => el.naturalWidth > 800))
    await image.evaluate((el) =>
      Promise.allSettled(el.parentElement.getAnimations().map((a) => a.finished)),
    )
    assert.equal(await p.locator('.edition').textContent(), 'Collection / 0' + (index + 1))
    const box = await image.boundingBox()
    assert(
      box.x >= 0 &&
        box.x + box.width < caption.x &&
        box.width > 720 &&
        box.y > 0 &&
        Math.abs(box.y + box.height - 675) < 28 &&
        box.y + box.height < 710,
    )
    await snap(p, 'inspection-' + ids[index])
  }
  for (let i = 0; i < 7; i++) await p.keyboard.press('ArrowRight')
  assert.equal(await inspected(p).getAttribute('src'), '/photos/bred.webp')
  await p.mouse.move(900, 420)
  await p.mouse.down()
  await p.mouse.move(690, 420, { steps: 5 })
  await p.mouse.up()
  assert.equal(await inspected(p).getAttribute('src'), '/photos/royal-inspect.webp')
  await p.keyboard.press('Escape')
  await scene(p, 'closet')
  await shoe(p, 2).click()
  await state(p, 'focus')
  await inspectReady(p)
  await button(p, 'Back to Closet').click()
  await scene(p, 'closet')
  await button(p, 'Back to Man Cave').click()
  await scene(p, 'studio')
  await p.reload()
  await scene(p, 'studio')
  assert.equal(await p.locator('.skip').count(), 0)
  await p.close()
  console.log(
    'Six images decoded. Drag, fixed shelf and lighting, direct selection, preview, rapid keys, wrap, focus and return passed.',
  )
}
async function phoneTour() {
  const phone = await open({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  await scene(phone, 'studio')
  assert.equal(await phone.locator('.skip').count(), 0)
  await snap(phone, 'mobile-wide')
  await button(phone, 'Explore closet').tap()
  await scene(phone, 'closet')
  await snap(phone, 'mobile-closet')
  await shoe(phone, 0).tap()
  await scene(phone, 'browse')
  const cdp = await phone.context().newCDPSession(phone)
  const touch = (type, x) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ x, y: 420, id: 0 }],
    })
  async function swipe(a, b) {
    await touch('touchStart', a)
    for (let i = 1; i <= 5; i++) await touch('touchMove', a + ((b - a) * i) / 5)
    await touch('touchEnd')
  }
  await swipe(320, 140)
  await settled(phone, 1)
  await swipe(90, 265)
  await settled(phone, 0)
  await button(phone, 'Previous sneaker').tap()
  await settled(phone, 5)
  await dot(phone, 3).tap()
  await settled(phone, 3)
  await active(phone).tap()
  await state(phone, 'focus')
  await inspectReady(phone)
  await snap(phone, 'phone-focus')
  await swipe(320, 140)
  assert.equal(await inspected(phone).getAttribute('src'), '/photos/ko.webp')
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [768, 1024],
  ]) {
    await phone.setViewportSize({ width, height })
    const box = await inspected(phone).boundingBox()
    assert(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height)
    await snap(phone, 'inspection-mobile-' + width)
  }
  await phone.setViewportSize({ width: 390, height: 844 })
  await button(phone, 'Back to Closet').tap()
  await scene(phone, 'closet')
  await select(phone, 4)
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1280, 720],
  ]) {
    await phone.setViewportSize({ width, height })
    await phone.waitForTimeout(200)
    for (const i of [1, 2, 4, 0]) {
      await dot(phone, i).tap()
      await settled(phone, i)
      await layout(phone)
      if (i === 0 || i === 1) await snap(phone, width + '-' + ids[i])
    }
  }
  await button(phone, 'Back to Closet').tap()
  await scene(phone, 'closet')
  await phone.close()
}
async function flickTour() {
  const flick = await open({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  // The intro may finish by itself while the tap is under way.
  if (await flick.locator('.skip').count())
    await button(flick, 'Skip intro')
      .tap({ timeout: 2000 })
      .catch(() => {})
  await scene(flick, 'studio')
  await button(flick, 'Explore closet').tap()
  await scene(flick, 'closet')
  await select(flick, 0)
  const touchSession = await flick.context().newCDPSession(flick)
  for (let i = 0; i < 3; i++) {
    for (const [type, x] of [
      ['touchStart', 330],
      ['touchMove', 235],
      ['touchMove', 120],
      ['touchEnd', null],
    ]) {
      await touchSession.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x ? [{ x, y: 395, id: 0 }] : [],
      })
    }
  }
  await settled(flick, 3)
  await button(flick, 'Back to Closet').tap()
  await scene(flick, 'closet')
  await flick.keyboard.press('Escape')
  await scene(flick, 'studio')
  await flick.close()
}

const pause = (p, ms) => p.waitForTimeout(ms)
const near = (a, b, slack, label) =>
  assert(
    ['x', 'y', 'width', 'height'].every((key) => Math.abs(a[key] - b[key]) <= slack),
    label + ' ' + JSON.stringify([a, b]),
  )
// Record the moving object on every frame to catch jumps.
const record = (p, selector) =>
  p.evaluate((query) => {
    window.trail = []
    // Use the clock that the animations run on.
    const sample = (now) => {
      const element = document.querySelector(query)
      if (element && getComputedStyle(element).visibility === 'visible') {
        const box = element.getBoundingClientRect()
        const center = [box.x + box.width / 2, box.y + box.height / 2]
        window.trail.push([...center, box.width, now])
      }
      window.trailing = requestAnimationFrame(sample)
    }
    window.trailing = requestAnimationFrame(sample)
  }, selector)
// Act at an exact point of a move, independent of how fast the machine is.
// Holding frames keeps the pose for a screenshot.
const midway = (p, kind, from, action) =>
  p.evaluate(
    ([kind, from, action]) =>
      new Promise((resolve, reject) => {
        const real = window.requestAnimationFrame
        const started = performance.now()
        const progress = () => {
          if (kind === 'camera')
            return document.querySelector('.world').style.getPropertyValue('--room') < 1 ? 1 : 0
          if (kind.startsWith('.')) {
            const item = document.querySelector(kind)
            return Number(item.style.getPropertyValue('--away'))
          }
          const photo = document.querySelector(`.inspection-slide[data-index="${kind}"] img`)
          const flight = photo.getAnimations()[0]
          return flight ? flight.currentTime / 760 : 0
        }
        const check = () => {
          const now = progress()
          if (performance.now() - started > 6000) return reject(Error('Never moving: ' + kind))
          if (now < from || now >= 1 + (kind === 'camera')) return real(check)
          if (action === 'hold') {
            const queue = []
            const paused = document.getAnimations().filter((a) => a.playState === 'running')
            paused.forEach((a) => a.pause())
            window.requestAnimationFrame = (callback) => queue.push(callback)
            window.resume = () => {
              window.requestAnimationFrame = real
              queue.forEach((callback) => real(callback))
              paused.forEach((a) => a.play())
            }
          } else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
          resolve(now)
        }
        check()
      }),
    [kind, from, action],
  )
async function hold(p, kind, from, label) {
  await midway(p, kind, from, 'hold')
  await snap(p, label)
  await p.evaluate(() => window.resume())
}
const trail = (p) =>
  p.evaluate(() => {
    cancelAnimationFrame(window.trailing)
    return window.trail
  })
function continuous(points, label) {
  let worst = 0
  let where = 0
  for (let i = 1; i < points.length; i++) {
    const [x, y, width, time] = points[i]
    const [px, py, pw, before] = points[i - 1]
    // Allow for a dropped frame: compare speed, not distance.
    // The recorder can run before the room draws, so a position may belong to
    // the frame before it.
    const earlier = i > 1 ? before - points[i - 2][3] : 0
    const frames = Math.max(16.7, time - before, earlier) / 16.7
    const speed = Math.hypot(x - px, y - py, width - pw) / frames
    if (speed > worst) [worst, where] = [speed, i]
  }
  const around = points.slice(Math.max(0, where - 3), where + 3)
  const list = around.map((point) => point.map(Math.round).join(',')).join(' ')
  assert(worst < 90, `${label} jumped ${worst.toFixed(1)}px in a frame: ${list}`)
}
async function motion() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await arrived(p)
  await pause(p, 400)

  // Turn a sneaker around in mid-air, then land it exactly where it started.
  const rest = await shoe(p, 1).locator('.sneaker').boundingBox()
  await record(p, '.inspection-slide[data-index="1"] img')
  // Arm each trigger before the click. A slow machine can finish a move first.
  await Promise.all([midway(p, '1', 0.4, 'escape'), shoe(p, 1).locator('.sneaker').click()])
  await scene(p, 'studio')
  continuous(await trail(p), 'Interrupted extraction')
  await p.mouse.move(700, 800)
  await p.evaluate(() => document.activeElement.blur())
  await pause(p, 700)
  near(await shoe(p, 1).locator('.sneaker').boundingBox(), rest, 1.5, 'Returned sneaker')

  // Catch a returning sneaker to bring it back out.
  await Promise.all([hold(p, '1', 0.25, 'motion-extract'), shoe(p, 1).locator('.sneaker').click()])
  await inspectReady(p)
  await Promise.all([midway(p, '1', 0.2, 'hold'), p.keyboard.press('Escape')])
  const flying = await p.locator('.inspection-slide[data-index="1"] img').boundingBox()
  await p.mouse.click(flying.x + flying.width / 2, flying.y + flying.height / 2)
  await p.evaluate(() => window.resume())
  await inspectReady(p)
  await scene(p, 'browse')
  await p.keyboard.press('Escape')
  await scene(p, 'studio')
  await pause(p, 300)

  // Change direction while walking to the closet.
  await record(p, '.cabinet')
  await Promise.all([midway(p, 'camera', 1, 'escape'), button(p, 'Explore closet').click()])
  await scene(p, 'studio')
  continuous(await trail(p), 'Interrupted approach')

  // LEDs pass through intermediate colors, including back to the default.
  const blend = (selector) =>
    p.evaluate(async (selector) => {
      const seen = new Set()
      document.querySelector(selector).click()
      const end = performance.now() + 1200
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame)
        seen.add(getComputedStyle(document.querySelector('.cove')).backgroundColor)
      }
      return seen.size
    }, selector)
  await p.click('.bulb')
  for (const choice of ['[aria-label=Red]', '[aria-label=Blue]', '.restore']) {
    assert((await blend(choice)) > 3, choice + ' should blend')
    if (choice.includes('Blue')) await snap(p, 'motion-blue')
  }
  await p.keyboard.press('Escape')
  await p.close()
}
// The résumé is large enough to read and scrolls to its end.
async function reading(p, box) {
  const { source, pages } = JSON.parse(await readFile('src/resume.json', 'utf8'))
  const pdf = await readFile('resume/resume.pdf')
  assert(
    createHash('sha256').update(pdf).digest('hex').startsWith(source),
    'The PDF has changed. Run npm run resume.',
  )
  assert(box.width > 740 && box.x + box.width < 840, JSON.stringify(box))
  assert(Math.abs(box.width / box.height - pages[0].width / pages[0].height) < 0.002)
  assert(
    await p
      .locator('.carried-resume .page-print')
      .evaluateAll((all) => all.every((img) => img.complete && img.naturalWidth)),
  )
  assert.match(await p.locator('.carried-resume').textContent(), /Expected: Spring 2030/)
  assert.equal(await p.locator('a[download], a[href$=".pdf"]').count(), 0)
  await p.mouse.move(400, 500)
  await p.mouse.wheel(0, 3000)
  await pause(p, 500)
  const end = await p.locator('.carried-resume').boundingBox()
  assert(
    end.y < box.y && end.y + end.height < 900,
    'The end is out of reach ' + JSON.stringify(end),
  )
  await snap(p, 'resume-end')
}
async function objects() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await arrived(p)

  // The resume and phone leave the room and return to the same place.
  for (const [page, holder, item] of [
    ['resume', '.board', '.paper'],
    ['contact', '.dock', '.phone'],
  ]) {
    await p.mouse.move(700, 800)
    await pause(p, 1200)
    const before = await p.locator(item).boundingBox()
    await p.locator(holder).hover()
    await pause(p, 350)
    await snap(p, 'motion-hover-' + page)
    assert.equal(
      await p.locator(holder + ' .label').evaluate((el) => getComputedStyle(el).opacity),
      '1',
    )
    await Promise.all([
      hold(p, '.carried-' + page, 0.15, 'motion-lift-' + page),
      p.locator(holder).click(),
    ])
    await p.click('.back')
    await p.locator(`${holder}:not([data-taken])`).waitFor()
    await pause(p, 1200)
    await record(p, '.carried-' + page)
    await Promise.all([midway(p, '.carried-' + page, 0.4, 'escape'), p.locator(holder).click()])
    await p.locator(`${holder}:not([data-taken])`).waitFor()
    continuous(await trail(p), 'Interrupted ' + page)
    await p.locator(holder).click()
    await pause(p, 1300)
    await snap(p, 'motion-' + page)
    const open = await p.locator('.carried-' + page).boundingBox()
    assert(open.height > 500 && open.x >= 0 && open.y >= 60)
    if (page === 'resume') await reading(p, open)
    else assert(open.y + open.height <= 900)
    await p.click('.back')
    await p.locator(`${holder}:not([data-taken])`).waitFor()
    await p.mouse.move(700, 800)
    await p.evaluate(() => document.activeElement.blur())
    await pause(p, 1300)
    near(await p.locator(item).boundingBox(), before, 1.5, 'Returned ' + page)
  }

  await p.close()
}
async function entrance() {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  latest = p
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(e.message))
  // Follow the entrance from inside the page, so that nothing slows it down.
  await p.addInitScript(() => {
    const seen = (window.seen = [])
    let last = 0
    const watch = (now) => {
      const main = document.querySelector('main')
      const at = (selector) => {
        const el = main?.querySelector(selector)
        return el ? +getComputedStyle(el).opacity : 0
      }
      if (main)
        seen.push({
          now,
          gap: now - last,
          ready: main.matches('.ready'),
          scene: main.dataset.scene,
          dark: at('.curtain span'),
          lamp: at('.curtain span:last-child'),
          panel: at('.welcome'),
          ringing: main.matches('[data-ringing]'),
          shake: getComputedStyle(main.querySelector('.phone')).rotate,
          glow: +getComputedStyle(main.querySelector('.dock'), ':before').opacity,
          camera: main.querySelector('.world').style.transform,
        })
      last = now
      if (seen.at(-1)?.scene !== 'studio' || now < window.until) requestAnimationFrame(watch)
      if (seen.at(-1)?.scene === 'studio') window.until ??= now + 700
    }
    requestAnimationFrame(watch)
  })
  await p.goto(url)
  await p.locator('.ready').waitFor({ timeout: 30000 })
  await arrived(p)
  await pause(p, 900)
  const seen = await p.evaluate(() => window.seen)
  // Black while it loads, and until the room draws smoothly.
  assert(seen.filter(({ ready }) => !ready).every(({ dark, panel }) => dark > 0.99 && !panel))
  const played = seen.slice(
    // From the last frame that is fully dark.
    seen.findIndex(({ ready, dark }) => ready && dark < 0.998) - 1,
  )
  for (let i = 1; i < played.length; i++) assert(played[i].dark <= played[i - 1].dark)
  assert.equal(played.at(-1).dark, 0)
  assert.equal(played.at(-1).lamp, 0)
  assert(
    played.some(({ dark, lamp }) => dark < 0.7 && lamp > 0.9),
    'The lamps follow in turn',
  )
  assert(
    played.every(({ panel, dark }) => !panel || dark < 0.1),
    'The panel comes with the light',
  )
  assert.notEqual(played[0].camera, played.at(-1).camera)
  // Its own clock makes up for short stalls and leaves out the rest of long ones.
  const long = played.slice(1).reduce((all, { gap }) => all + Math.max(0, gap - 200), 0)
  const took = played.find(({ scene }) => scene === 'studio').now - played[0].now
  console.log(`Entrance: ${Math.round(took)} ms, of which ${Math.round(long)} ms stalled.`)
  assert(took > 1950 && took - long < 2700, 'Entrance ' + took + ' ' + long)
  // The phone rings as the lights come up, in two short bursts.
  const quiet = ({ shake }) => shake === 'none' || Math.abs(parseFloat(shake)) < 0.01
  assert(played.filter(({ ringing }) => !ringing).every((at) => quiet(at) && !at.panel && !at.glow))
  const shaking = played.filter((at) => !quiet(at))
  assert(shaking.length > 3, 'The phone does not ring')
  assert(
    shaking.every(({ shake }) => Math.abs(parseFloat(shake)) < 1),
    'It shakes too much',
  )
  assert(shaking.at(-1).now - shaking[0].now < 900, 'It rings too long')
  assert.equal(played.at(-1).glow, 1)

  const panel = p.locator('.welcome')
  const open = () => panel.getAttribute('data-open')
  const text =
    'Welcome to my space! I’m Mert, a Business Economics student at UCLA. Feel free to look around.'
  assert.equal(await panel.innerText(), text)
  assert.equal(await panel.locator('a, input').count(), 0)
  // It stands above the phone and points at it, clear of everything around. All
  // of it is read in one frame, once a resized room has been laid out again.
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height })
    const placed = () =>
      p.evaluate(() => {
        const at = (selector) => document.querySelector(selector).getBoundingClientRect()
        const [box, phone, screen] = ['.welcome', '.phone', '.monitor'].map(at)
        const bubble = document.querySelector('.welcome')
        const tip =
          box.left + bubble.clientLeft + parseFloat(getComputedStyle(bubble, ':after').left)
        const frames = Math.max(
          ...[...document.querySelectorAll('.gallery .mount:not(.extra)')].map(
            (el) => el.getBoundingClientRect().bottom,
          ),
        )
        const gap = phone.top - box.bottom
        return {
          sized: innerWidth,
          gap,
          off: Math.abs(tip - phone.left - phone.width / 2),
          left: box.left,
          monitor: screen.left - box.right,
          frames: box.top - frames,
        }
      })
    const right = ({ sized, gap, off, left, monitor, frames }) =>
      sized === width && gap > 0 && gap < 24 && off < 3 && left >= 8 && monitor > -1 && frames > -1
    let at = await placed()
    for (let i = 0; i < 20 && !right(at); i++) {
      await pause(p, 250)
      at = await placed()
    }
    assert(right(at), JSON.stringify(at))
  }
  await snap(p, 'entrance-panel')
  // Hovering names each object and leaves the panel alone.
  for (const [object, label] of [
    ['.vista', '.vista .label'],
    ['.dock', '.dock .label'],
    ['.cabinet', '.cabinet-label'],
  ]) {
    await p.hover(object)
    await p.waitForFunction(
      (label) => getComputedStyle(document.querySelector(label)).opacity === '1',
      label,
      { timeout: 2000 },
    )
  }
  await snap(p, 'entrance-label')
  assert.equal(await open(), 'true')
  // An empty part of the room leaves it alone as well.
  await p.mouse.click(700, 870)
  assert.equal(await open(), 'true')
  await button(p, 'Dismiss message').click()
  await pause(p, 900)
  assert.equal(await open(), 'false')
  assert.equal(await panel.evaluate((el) => getComputedStyle(el).visibility), 'hidden')
  // Once per session.
  await p.reload()
  await p.locator('.ready').waitFor({ timeout: 30000 })
  assert.equal(await p.locator('main').getAttribute('data-scene'), 'studio')
  assert.equal(await p.locator(':is(.welcome, .curtain, .skip)').count(), 0)
  await p.close()

  // Skipping keeps the message, and a visitor can go anywhere right away.
  const q = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  latest = q
  await q.goto(url)
  await q.locator('.ready').waitFor({ timeout: 30000 })
  await q.keyboard.press('Escape')
  await arrived(q)
  await q.waitForFunction(
    () => getComputedStyle(document.querySelector('.curtain')).visibility === 'hidden',
    null,
    { timeout: 3000 },
  )
  assert.equal(await q.locator('.welcome').getAttribute('data-open'), 'true')
  await q.click('.vista')
  await q.waitForSelector('main[data-page=nature]')
  assert.equal(await q.locator('.welcome').getAttribute('data-open'), 'false')
  await q.close()

  // Left alone, it goes after ten seconds. The phone opens Contact all along.
  const alone = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  latest = alone
  alone.setDefaultTimeout(8000)
  await alone.goto(url)
  await alone.locator('main[data-ringing] .welcome[data-open=true]').waitFor({ timeout: 30000 })
  const since = await alone.evaluate(() => performance.now())
  await alone.locator('.welcome[data-open=false]').waitFor({ state: 'attached', timeout: 20000 })
  const lasted = (await alone.evaluate(() => performance.now())) - since
  assert(lasted > 9000 && lasted < 13500, 'The message stayed ' + lasted)
  await pause(alone, 900)
  assert.equal(await alone.locator('.welcome').isVisible(), false)
  assert.equal(await alone.locator('main[data-entrance]').count(), 0)
  await alone.close()
  const early = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  latest = early
  early.setDefaultTimeout(8000)
  await early.goto(url)
  await early.locator('main[data-ringing]').waitFor({ timeout: 30000 })
  await early.locator('.dock').click()
  await early.waitForSelector('main[data-page=contact]')
  assert.equal(await early.evaluate(() => location.hash), '#contact')
  assert.equal(await early.locator('.welcome').getAttribute('data-open'), 'false')
  await early.locator('.contact-card .copy-email').click({ trial: true })
  await early.keyboard.press('Escape')
  await early.locator('.dock:not([data-taken])').waitFor()
  await early.close()

  // The navigation answers while the room is still dark.
  const r = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  latest = r
  await r.goto(url)
  await r.locator('main[data-scene=intro] nav a[href="#contact"]').click()
  await r.waitForSelector('main[data-page=contact]')
  await r.locator('.ready').waitFor({ timeout: 30000 })
  await r.waitForFunction(
    () => getComputedStyle(document.querySelector('.curtain')).visibility === 'hidden',
    null,
    { timeout: 3000 },
  )
  assert.equal(await r.locator('.welcome[data-open=true]').count(), 0)
  await r.close()

  // Reduced motion shows the lit room and the panel at once.
  const still = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  latest = still
  await still.goto(url)
  await still.locator('.welcome[data-open=true]').waitFor({ timeout: 30000 })
  assert.equal(await still.locator('main').getAttribute('data-scene'), 'studio')
  assert.equal(
    await still
      .locator('.curtain span')
      .last()
      .evaluate((el) => el.style.opacity),
    '0',
  )
  assert.equal(await still.evaluate(() => document.getAnimations().length), 0)
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await still.setViewportSize({ width, height })
    await pause(still, 200)
    await fits(still, '.welcome, .welcome button')
    await snap(still, 'entrance-' + width)
  }
  await button(still, 'Dismiss message').click()
  assert.equal(await still.locator('.welcome').getAttribute('data-open'), 'false')
  await still.close()
}
async function about() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await arrived(p)
  const panel = p.locator('.desk-profile')
  const lead = p.locator('.window:not(.browser)')
  const current = (name) =>
    p.waitForFunction(
      (name) => document.querySelector('nav [aria-current=page]')?.textContent === name,
      name,
    )
  const hash = (want) => p.waitForFunction((want) => location.hash === want, want)
  const focused = (p) => p.waitForFunction(() => document.activeElement.matches('.desk-profile'))
  // The About link lights the monitor and turns to the panel on it.
  await p.hover('nav a[href="#about"]')
  await p.waitForSelector('main[data-pointed=projects]')
  await p.click('nav a[href="#about"]')
  await p.waitForSelector('main[data-page=projects]')
  await hash('#about')
  await current('About')
  await focused(p)
  assert.deepEqual(await panel.locator('h2, p, h3, dt, dd').allTextContents(), [
    'UCLA · Business Economics',
    'Mert Akalin',
    "I'm a Business Economics student at UCLA with a strong interest in finance and entrepreneurship.",
    "I'm curious about how businesses grow and how AI can be used to solve real problems.",
    'Learning & Building',
    'Finance',
    'Financial AnalysisStrengthening my understanding of accounting, valuation, and financial modeling.',
    'AI',
    'AI & AutomationBuilding tools with AI and experimenting with ways to improve business workflows.',
    'Web',
    'Web DesignDesigning and building interactive websites with motion and 3D.',
  ])
  assert.deepEqual(await panel.locator('a').evaluateAll((all) => all.map((a) => a.hash)), [
    '#nature',
    '#projects/websites',
  ])
  // The showcase is open beside it, though not in front.
  await lead.waitFor()
  assert.equal(await p.locator('.window[data-front], [data-icon=about]').count(), 0)
  assert.equal(await p.locator('.portfolio:not(.leaving)').count(), 0)
  await pause(p, 1900)
  // It stands on the right, with wallpaper all around and nothing cut off.
  const box = await panel.boundingBox()
  assert(box.x > 900 && box.x + box.width < 1420 && box.y > 90, JSON.stringify(box))
  assert(box.y + box.height < 830, JSON.stringify(box))
  const whole = (p) =>
    p.locator('.widgets').evaluate((el) => el.scrollHeight <= el.clientHeight + 1)
  assert(await whole(p), 'The panel scrolls')
  await snap(p, 'about-panel')
  // The widgets change in place, and two of them lead somewhere.
  await panel.locator('.sport').click()
  assert.match(await panel.locator('.sport').innerText(), /Fantasy football/)
  await panel.locator('.sport').click()
  await panel.getByRole('button', { name: 'Web Design' }).click()
  assert(await panel.locator('dd').last().isVisible())
  await panel.locator('.sites').click()
  await hash('#projects/websites')
  await button(p, 'Close websites').click()
  await p.click('nav a[href="#about"]')
  await focused(p)
  await panel.locator('.outdoors').click()
  await hash('#nature')
  await p.keyboard.press('Escape')
  await p.waitForSelector('main:not([data-page])')
  await pause(p, 1600)
  await p.click('nav a[href="#about"]')
  await focused(p)
  await pause(p, 1600)

  // Windows keep to the left of it: opened, dragged, widened and maximized.
  const clear = async (what) => {
    const at = await lead.boundingBox()
    assert(at.x + at.width <= box.x, what + ' covers the panel ' + JSON.stringify(at))
    return at
  }
  await p.click('[data-icon="lead-finder"]')
  await lead.waitFor()
  await hash('#projects/lead-finder')
  await current('Projects')
  await pause(p, 350)
  let at = await clear('The showcase')
  await snap(p, 'about-beside')
  await p.mouse.move(at.x + 200, at.y + 20)
  await p.mouse.down()
  await p.mouse.move(1300, at.y + 60, { steps: 5 })
  await p.mouse.up()
  at = await clear('A dragged window')
  await p.mouse.move(at.x + at.width, at.y + 200)
  await p.mouse.down()
  await p.mouse.move(1300, at.y + 200, { steps: 5 })
  await p.mouse.up()
  await clear('A widened window')
  await button(p, 'Maximize projects').click()
  await pause(p, 80)
  await clear('A maximized window')

  // About turns to the panel and leaves the window open. Using the window, or
  // the link to Projects, turns back to it.
  for (const back of [
    () => lead.locator('h2').click(),
    () => p.click('nav a[href="#projects"]'),
    () => p.click('[data-task="projects"]'),
  ]) {
    await p.click('nav a[href="#about"]')
    await hash('#about')
    await current('About')
    await focused(p)
    assert(await lead.isVisible())
    assert.equal(await p.locator('.window[data-front]').count(), 0)
    await back()
    await p.waitForSelector('.window[data-front]')
    await hash('#projects/lead-finder')
    await current('Projects')
  }
  // Put away, it stays away when the visitor turns to the profile.
  await button(p, 'Minimize projects').click()
  await hash('#projects')
  await p.click('nav a[href="#about"]')
  await hash('#about')
  assert.equal(await lead.getAttribute('data-state'), 'minimized')

  // From the jersey gallery, and with one Escape back to the room.
  await p.evaluate(() => (location.hash = '#about/curry'))
  await p.waitForSelector('main[data-page=about][data-jersey=curry]')
  await pause(p, 1300)
  await p.click('nav a[href="#about"]')
  await p.waitForSelector('main[data-page=projects]')
  await focused(p)
  await pause(p, 1300)
  await p.keyboard.press('Escape')
  await p.waitForSelector('main:not([data-page])')
  await p.close()

  const small = await open({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  await arrived(small)
  // On a phone About shows the profile alone.
  await small.evaluate(() => (location.hash = '#about'))
  await focused(small)
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1366, 650],
    [1920, 1080],
  ]) {
    await small.setViewportSize({ width, height })
    await pause(small, 1300)
    if (width < 760 || height < 510)
      assert.equal(await small.locator('.window[data-state=open]').count(), 0)
    await fits(small, '.desk-profile, .desk-profile h2, .desk-icons button')
    const [a, b, bar] = await Promise.all(
      ['.desk-profile', '.desk-icons button', '.taskbar'].map((part) =>
        small.locator(part).first().boundingBox(),
      ),
    )
    assert(b.x + b.width <= a.x || b.y + b.height <= a.y, 'The panel covers an icon')
    assert(a.y + a.height < bar.y, 'The panel covers the taskbar')
    if (width > 760 && height > 600) assert(await whole(small), 'The panel scrolls at ' + width)
    await snap(small, 'about-' + width)
    // The last line can be reached.
    const widgets = small.locator('.widgets')
    await widgets.evaluate((el) => (el.scrollTop = el.scrollHeight))
    const last = await small.locator('.skills [data-chosen] dd').boundingBox()
    assert(last.y + last.height <= a.y + a.height + 1, 'The panel is cut off at ' + width)
    await widgets.evaluate((el) => (el.scrollTop = 0))
  }
  // A window fills a phone. About puts it away to show the panel.
  await small.setViewportSize({ width: 390, height: 844 })
  await pause(small, 1300)
  await small.locator('[data-icon="lead-finder"]').tap()
  await small.waitForSelector('.window[data-front]')
  await small.evaluate(() => (location.hash = '#about'))
  await small.locator('.window').waitFor({ state: 'hidden' })
  await focused(small)
  await small.waitForFunction(() => location.hash === '#about')
  await small.locator('[data-task="projects"]').tap()
  await small.waitForSelector('.window[data-front]')
  await small.waitForFunction(() => location.hash === '#projects/lead-finder')
  await small.close()

  // A shared address, with reduced motion.
  const still = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  latest = still
  await still.goto(url + '#about')
  await still.waitForSelector('.desk-profile[data-current]')
  await focused(still)
  assert.equal(await still.evaluate(() => document.getAnimations().length), 0)
  assert.equal(await still.locator('.welcome').count(), 0)
  await still.close()
}
async function navigation() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await arrived(p)

  // Both the page and the phone offer the same contact actions.
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await p.click('nav a[href="#contact"]')
  await p.locator('.carried-contact[data-open]').waitFor()
  await pause(p, 1300)
  const email = 'mertakalin30@ucla.edu'
  for (const area of ['.portfolio', '.contact-card']) {
    const mail = p.locator(area + ' a[href^="mailto:"]')
    assert.equal(await mail.getAttribute('href'), 'mailto:' + email)
    const linkedin = p.locator(area + ' a[href="https://www.linkedin.com/in/mertakalin"]')
    assert.equal(await linkedin.getAttribute('target'), '_blank')
    await mail.click({ trial: true })
    await linkedin.click({ trial: true })
    await p.evaluate(() => navigator.clipboard.writeText(''))
    await p.locator(area + ' .copy-email').click()
    await p.locator(area + ' .copy-result', { hasText: 'Copied' }).waitFor()
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), email)
    await pause(p, 350)
    await snap(p, area === '.portfolio' ? 'contact-page' : 'contact-phone')
  }
  assert.equal(await p.locator('.card-name').textContent(), 'Mert Akalin')
  assert.equal(
    await p.locator('.carried .notice').evaluate((el) => getComputedStyle(el).opacity),
    '0',
  )
  const title = await p.locator('#page-title').boundingBox()
  const first = await p.locator('.portfolio .contact-email').boundingBox()
  assert(title.width > 300 && first.y > title.y + title.height, 'The page should read downward')
  await p.click('.back')
  await pause(p, 1300)

  // The navbar and the room point at each other and lead to the same sections.
  for (const [page, object] of [
    ['about', '.story'],
    ['nature', '.vista'],
    ['projects', '.monitor'],
    ['resume', '.board'],
    ['contact', '.dock'],
  ]) {
    await p.locator(object).first().hover()
    await p.waitForSelector(`main[data-pointed=${page}]`)
    await pause(p, 420)
    // The photograph is an extra, so it has no navbar link.
    const inNavbar = page !== 'nature'
    if (inNavbar) {
      const marker = await p.locator('.nav-marker').boundingBox()
      const link = await p.locator(`nav a[href="#${page}"]`).boundingBox()
      assert(Math.abs(marker.x - link.x) < 1.5 && Math.abs(marker.width - link.width) < 1.5)
    }
    if (page === 'about' || page === 'projects') await snap(p, 'motion-hover-' + page)
    await p.locator(object).first().click()
    await p.waitForSelector(`main[data-page=${page}]`)
    await pause(p, 1100)
    if (page === 'about') await snap(p, 'motion-about')
    await p.click('.back')
    await pause(p, 1100)
    if (!inNavbar) continue
    await p.click(`nav a[href="#${page}"]`)
    // About turns to the profile on the monitor.
    if (page === 'about') await p.waitForSelector('.desk-profile[data-current]')
    else await p.waitForSelector(`main[data-page=${page}]`)
    await p.keyboard.press('Escape')
    await p.waitForSelector('main:not([data-page])')
    await pause(p, 1100)
  }
  assert.equal(await p.locator('.portfolio').count(), 0)

  await p.close()

  // Without the board in reach, the page opens over everything.
  const small = await open({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  await arrived(small)
  await small.evaluate(() => (location.hash = '#resume'))
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ]) {
    await small.setViewportSize({ width, height })
    await pause(small, 1300)
    await snap(small, 'resume-' + width)
    await button(small, 'Read résumé').tap()
    await pause(small, 500)
    await fits(small, '.reader dialog, .reader-close')
    const sheet = await small.locator('.reader-pages img').first().boundingBox()
    assert(sheet.width >= 780, 'Résumé ' + sheet.width)
    await snap(small, 'resume-reader-' + width)
    if (width === 390) await button(small, 'Close').tap()
    else await small.keyboard.press('Escape')
    await small.locator('.reader dialog[open]').waitFor({ state: 'detached' })
    assert.equal(await small.locator('main').getAttribute('data-page'), 'resume')
  }
  await small.close()
}
const selected = (p) =>
  p.evaluate(() => {
    const id = document.querySelector('main').dataset.jersey
    const name = document.querySelector('.roster-name[data-active=true]')
    const thumb = document.querySelector('.roster-thumbs [aria-current]').ariaLabel
    const title = document.querySelector('.roster [role=status]').textContent
    return { id, hash: location.hash, text: name.textContent, thumb, title }
  })
const players = [
  ['zion', 'Zion Williamson', 1, 'New Orleans Pelicans'],
  ['lebron', 'LeBron James', 23, 'Los Angeles Lakers'],
  ['curry-blue', 'Stephen Curry', 30, 'Golden State Warriors', 'Blue'],
  ['derozan', 'DeMar DeRozan', 10, 'Toronto Raptors'],
  ['poole', 'Jordan Poole', 3, 'Golden State Warriors'],
  ['wiggins', 'Andrew Wiggins', 22, 'Golden State Warriors'],
  ['curry', 'Stephen Curry', 30, 'Golden State Warriors', 'The Town'],
]
const curryNote = 'My favorite player ever and the reason I started watching basketball.'
const jerseyNotes = [
  'Been a fan since watching his crazy dunks at Duke.',
  "It's LeBron, the GOAT.",
  curryNote,
  'Loved watching him in Toronto in 2018 before he got traded.',
  'One of my favorite Warriors before he got traded.',
  'His 2022 playoff run was so essential to the Warriors winning the championship.',
  curryNote,
]
const [poole, wiggins, curry] = [4, 5, 6]
async function facing(p, i, center = 0.275) {
  const [id, name, number, team, edition] = players[i]
  await p.waitForSelector(`main[data-jersey=${id}]`)
  await pause(p, 1250)
  // A busy computer can start the move late. Wait for the frame to rest, but not forever.
  const at = () =>
    p.locator('.mount.selected').evaluate((el) => {
      const { x, width } = el.getBoundingClientRect()
      return x + width
    })
  for (let i = 0, was = NaN, now = await at(); i < 12 && !(Math.abs(now - was) < 0.2); i++) {
    await pause(p, 120)
    was = now
    now = await at()
  }
  assert.deepEqual(await selected(p), {
    id,
    hash: '#about/' + id,
    text: `${name}No. ${number}${team}` + (edition ? ' · ' + edition : ''),
    thumb: `${name} ${number}` + (edition ? ', ' + edition : ''),
    title: `${name}, number ${number}` + (edition ? ', ' + edition : '') + '. ' + jerseyNotes[i],
  })
  const said = p.locator('.roster-notes [data-active=true]')
  assert.equal(await said.textContent(), jerseyNotes[i])
  assert.equal(await said.evaluate((el) => getComputedStyle(el).opacity), '1')
  const box = await p.locator('.mount.selected').boundingBox()
  const { width } = p.viewportSize()
  assert(Math.abs(box.x + box.width / 2 - width * center) < width * 0.012, JSON.stringify(box))
  const lit = await p
    .locator('.mount')
    .evaluateAll((all) =>
      all.map((el) => [el.dataset.jersey, Number(getComputedStyle(el, '::before').opacity)]),
    )
  assert.equal(lit.length, players.length)
  assert(
    lit.every(([at, light]) => (at === id ? light > 0.95 : light < 0.05)),
    'Lamp ' + lit,
  )
  // The strip brings the current thumbnail into view.
  const strip = await p.locator('.roster-thumbs').boundingBox()
  const thumb = await p.locator('.roster-thumbs [aria-current]').boundingBox()
  assert(
    thumb.x > strip.x + 15 && thumb.x + thumb.width < strip.x + strip.width - 15,
    'Thumbnail ' + JSON.stringify([strip, thumb]),
  )
}
async function gallery() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await arrived(p)
  const frames = p.locator('.mount .story')
  // The room keeps its three frames. The others appear only in the gallery.
  assert.equal(await frames.count(), 3)
  const extras = p.locator('.mount.extra')
  assert.equal(await extras.count(), 4)
  for (const extra of await extras.all()) assert.equal(await extra.isVisible(), false)
  for (let i = 0; i < 3; i++) {
    await frames.nth(i).click()
    await facing(p, poole + i)
    await snap(p, 'jersey-' + players[poole + i][0])
    await p.keyboard.press('Escape')
    await pause(p, 1100)
    assert(await frames.nth(i).evaluate((el) => document.activeElement === el))
  }
  await frames.nth(0).click()
  await facing(p, poole)
  const pages = await p.evaluate(() => history.length)
  await record(p, '.mount[data-jersey="wiggins"]')
  await p.keyboard.press('ArrowRight')
  await facing(p, wiggins)
  await button(p, 'Next jersey').click()
  await facing(p, curry)
  assert.equal(await button(p, 'Next jersey').getAttribute('aria-disabled'), 'true')
  await button(p, 'Next jersey').click({ force: true })
  await p.keyboard.press('ArrowRight')
  await facing(p, curry)
  await button(p, 'Jordan Poole 3').click()
  await facing(p, poole)
  // One sentence sits under the player and follows the jersey.
  assert.equal(await p.locator('#page-title').textContent(), 'My Jersey Collection')
  assert.equal(await p.locator('.roster :is(a, .notes-toggle)').count(), 0)
  const details = await p.locator('.roster-name[data-active=true]').boundingBox()
  const note = await p.locator('.roster-notes [data-active=true]').boundingBox()
  assert(note.y > details.y + details.height && note.y - details.y - details.height < 40)
  await fits(p, '.roster :is(h1, [data-active=true], button:not(.roster-thumbs button))')
  // Change direction part way.
  await p.keyboard.press('ArrowRight')
  await pause(p, 200)
  await p.keyboard.press('ArrowRight')
  await pause(p, 250)
  await p.keyboard.press('ArrowLeft')
  await facing(p, wiggins)
  const drag = async (dx, after) => {
    await p.mouse.move(400, 450)
    await p.mouse.down()
    await p.mouse.move(400 + dx, 452, { steps: 8 })
    await pause(p, 280)
    const held = await p.locator('.mount.selected').boundingBox()
    await p.mouse.up()
    await facing(p, after)
    return held
  }
  const rest = await p.locator('.mount.selected').boundingBox()
  // The frame follows the hand, then settles back after a short pull.
  const held = await drag(-50, wiggins)
  assert(Math.abs(rest.x - 50 - held.x) < 6, JSON.stringify([rest, held]))
  near(await p.locator('.mount.selected').boundingBox(), rest, 1.5, 'Released frame')
  await drag(-260, curry)
  await drag(-260, curry)
  await drag(240, wiggins)
  await p.mouse.click(30, 450)
  await facing(p, poole)
  continuous(await trail(p), 'Jersey wall')
  assert.equal(await p.evaluate(() => history.length), pages)
  // Through the rest of the collection, one by one and then in one move.
  for (let i = poole - 1; i >= 0; i--) {
    await p.keyboard.press('ArrowLeft')
    await facing(p, i)
    await snap(p, 'jersey-' + players[i][0])
  }
  assert.equal(await button(p, 'Previous jersey').getAttribute('aria-disabled'), 'true')
  assert.equal(await p.evaluate(() => history.length), pages)
  await p.keyboard.press('Escape')
  await pause(p, 1300)
  assert(await frames.nth(0).evaluate((el) => document.activeElement === el))
  assert.equal(await extras.first().isVisible(), false)
  await frames.nth(0).click()
  await facing(p, poole)
  await button(p, 'Stephen Curry 30, Blue').click()
  await facing(p, 2)
  await button(p, 'Stephen Curry 30, The Town').click()
  await pause(p, 300)
  await p.click('.back')
  await pause(p, 1200)
  assert(await frames.nth(2).evaluate((el) => document.activeElement === el))
  await frames.nth(2).click()
  await p.click('.back')
  await p.waitForSelector('main:not([data-page])')
  assert.equal(await p.locator('.roster-wall').count(), 0)
  await p.close()

  const phone = await open({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  await arrived(phone)
  await phone.evaluate(() => (location.hash = '#about/poole'))
  await facing(phone, poole, 0.5)
  const cdp = await phone.context().newCDPSession(phone)
  const swipe = async (from, to) => {
    for (const [type, x] of [
      ['touchStart', from],
      ['touchMove', (from + to) / 2],
      ['touchMove', to],
      ['touchEnd'],
    ])
      await cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: 300, id: 0 }],
      })
  }
  await swipe(300, 120)
  await facing(phone, wiggins, 0.5)
  await swipe(100, 290)
  await facing(phone, poole, 0.5)
  await snap(phone, 'jersey-phone')
  for (const [width, height] of [
    [320, 568],
    [768, 1024],
    [844, 390],
  ]) {
    await phone.setViewportSize({ width, height })
    await pause(phone, 300)
    await fits(
      phone,
      '.roster :is(h1, a, button:not(.roster-thumbs button), .roster-name[data-active=true] > *, .roster-notes [data-active=true])',
    )
    await snap(phone, 'jersey-' + width)
  }
  await phone.close()
}
const fits = async (p, selector) =>
  assert.deepEqual(
    await p.locator(selector).evaluateAll((all) =>
      all
        .map((el) => [el.textContent || el.ariaLabel, el.getBoundingClientRect()])
        .filter(
          ([, r]) =>
            r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1,
        )
        .map(([name, r]) => name + ' ' + JSON.stringify(r)),
    ),
    [],
    'Offscreen',
  )
// On a busy computer the camera waits out a stall, so it can arrive late.
const stopped = (p) =>
  p.waitForFunction(() => {
    const now = performance.now()
    const at = document.querySelector('.world').style.transform
    if (window.stood?.at !== at) window.stood = { at, since: now }
    return now - window.stood.since > 300
  })
async function journal() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await arrived(p)
  await pause(p, 300)
  const before = await p.locator('.landscape').boundingBox()
  await p.click('.vista')
  await pause(p, 1900)
  await stopped(p)
  assert.equal(await p.locator('.portfolio').count(), 0)
  const frame = await p.locator('.landscape').boundingBox()
  assert(frame.width > 1340 && frame.height > 700 && frame.y > 70, JSON.stringify(frame))
  const cover = p.locator('.journal-open')
  const closed = await cover.boundingBox()
  assert(closed.x > 1150 && closed.y > 580 && closed.x + closed.width < 1440, 'Closed journal')
  assert.match(await p.locator('.emboss').textContent(), /Mert Akalin/)
  await snap(p, 'journal-closed')
  // Read the angle of each leaf from the live page.
  const angles = () =>
    p
      .locator('[data-leaf]')
      .evaluateAll((all) =>
        all.map((el) => Math.round(Number(el.style.transform.match(/rotateY\((.+?)deg/)[1]))),
      )
  // A busy computer can take a moment longer over the last degrees.
  const turnedTo = async (count) => {
    const want = [0, 1, 2, 3].map((i) => (i < count ? -180 : 0))
    for (let i = 0; i < 10 && String(await angles()) !== String(want); i++) await pause(p, 100)
    assert.deepEqual(await angles(), want)
  }
  await p.evaluate(() => {
    window.turns = []
    const sample = (now) => {
      const one = document.querySelector('[data-leaf="0"]').style.transform
      window.turns.push([now, Number(one.match(/rotateY\((.+?)deg/)[1])])
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  // Change its mind while the cover is moving.
  await cover.focus()
  await p.keyboard.press('Enter')
  await pause(p, 420)
  const partial = (await angles())[0]
  assert(partial < -5 && partial > -175, 'Cover at ' + partial)
  await snap(p, 'journal-cover')
  await p.keyboard.press('Escape')
  await pause(p, 1500)
  await turnedTo(0)
  near(await cover.boundingBox(), closed, 1.5, 'Closed journal')
  assert(await cover.evaluate((el) => document.activeElement === el))
  await cover.click()
  await pause(p, 1000)
  await snap(p, 'journal-turn')
  await pause(p, 1600)
  // It opens at the title page, with the frontispiece beside it.
  await turnedTo(1)
  const status = p.locator('.journal [role=status]')
  assert.equal(await status.textContent(), 'Dream Destinations')
  assert(await p.evaluate(() => document.activeElement.textContent === 'Dream Destinations'))
  assert(
    await p
      .locator('.journal img')
      .evaluateAll((all) => all.length === 10 && all.every((img) => img.naturalWidth > 1000)),
  )
  assert.equal(await p.locator('.endpaper img').count(), 2)
  assert.doesNotMatch(await p.locator('.journal').textContent(), /interested in nature/)
  await snap(p, 'journal-title')
  // The landscape stays in view on every side of the open book.
  const book = await p.locator('.book').boundingBox()
  assert(book.x > 180 && book.x + book.width < 1260 && book.y > 90, JSON.stringify(book))
  // Each line of the index turns to its page.
  const index = p.locator('.title-page li button')
  assert.deepEqual(await index.locator('b').allTextContents(), [
    'Swiss Alps',
    'Norway',
    'Patagonia',
    'Lake Tahoe',
  ])
  for (const i of [0, 2, 3, 1]) {
    const later = i > 1
    await index.nth(i).click()
    await pause(p, later ? 1900 : 1500)
    await turnedTo(later ? 3 : 2)
    const facing = later ? ['Patagonia', 'Lake Tahoe'] : ['Swiss Alps', 'Norway']
    assert.equal(await status.textContent(), facing.join(', '))
    assert.deepEqual(await p.locator('.leaf .face:not([inert]) h2').allTextContents(), facing)
    if (i === 1) break
    await snap(p, later ? 'journal-later' : 'journal-open')
    await button(p, 'Previous page').click()
    if (later) {
      await pause(p, 1300)
      await turnedTo(2)
      await button(p, 'Previous page').click()
    }
    await pause(p, 1500)
  }
  assert.equal(await p.locator('.face:not([inert]) .plate img').count(), 2)
  await p.keyboard.press('ArrowRight')
  await pause(p, 1300)
  await turnedTo(3)
  assert.equal(await p.locator('.face:not([inert]) .plate img').count(), 2)
  assert.equal(await button(p, 'Next page').getAttribute('aria-disabled'), 'true')
  await p.keyboard.press('ArrowLeft')
  await pause(p, 1300)
  await p.keyboard.press('ArrowLeft')
  await pause(p, 300)
  await p.keyboard.press('ArrowRight')
  await pause(p, 1300)
  await turnedTo(2)
  const jumps = await p.evaluate(() =>
    window.turns.slice(2).map(([now, angle], i) => {
      const [[first], [time, last]] = window.turns.slice(i, i + 2)
      // The sample can be a frame old, so the movement may belong to the frame before.
      const passed = Math.max(now - time, time - first)
      return Math.abs(angle - last) / Math.max(1, Math.min(64, passed) / 16.7)
    }),
  )
  assert(Math.max(...jumps) < 16, 'The cover jumped ' + Math.max(...jumps))
  await button(p, 'Close journal').click()
  await pause(p, 2200)
  await turnedTo(0)
  await p.click('.back')
  await pause(p, 1700)
  await p.mouse.move(700, 880)
  await pause(p, 400)
  near(await p.locator('.landscape').boundingBox(), before, 1.5, 'Returned landscape')
  assert(await p.locator('.vista').evaluate((el) => document.activeElement === el))
  assert.equal(await p.locator('.book').isVisible(), false)
  await p.close()

  const small = await open({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  await arrived(small)
  await small.evaluate(() => (location.hash = '#nature'))
  await pause(small, 300)
  const inView = () =>
    small.evaluate(() =>
      [...document.querySelectorAll('.page')]
        .filter((el) => !el.closest('[inert]'))
        .filter((el) => {
          const box = el.getBoundingClientRect()
          return box.left >= 0 && box.right <= innerWidth && box.top >= 0
        })
        .map((el) => el.querySelector('h2')?.textContent),
    )
  await small.locator('.journal-open').tap()
  await pause(small, 300)
  assert.deepEqual(await inView(), ['Dream Destinations'])
  await snap(small, 'journal-phone')
  await small.locator('.title-page li button').last().tap()
  await pause(small, 300)
  for (const place of ['Lake Tahoe', 'Patagonia', 'Norway', 'Swiss Alps', 'Dream Destinations']) {
    assert.deepEqual(await inView(), [place])
    if (place === 'Dream Destinations') break
    await button(small, 'Previous page').tap()
    await pause(small, 300)
  }
  for (const [width, height] of [
    [320, 568],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1920, 1080],
  ]) {
    await small.setViewportSize({ width, height })
    await pause(small, 400)
    await fits(small, '.journal-controls button, .title-page :is(h2, li button)')
    await snap(small, 'journal-' + width)
  }
  await small.close()
}
async function monitor() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await arrived(p)
  const win = p.locator('.window')
  const icon = (id) => p.locator(`[data-icon="${id}"]`)
  const task = p.locator('[data-task="projects"]')
  const lead = 'lead-finder'
  const hash = (want) => p.waitForFunction((want) => location.hash === want, want)
  const front = () => p.locator('.window[data-front]').waitFor()
  const drag = async (from, dx, dy) => {
    await p.mouse.move(...from)
    await p.mouse.down()
    await p.mouse.move(from[0] + dx / 2, from[1] + dy / 2, { steps: 4 })
    await p.mouse.move(from[0] + dx, from[1] + dy, { steps: 4 })
    await p.mouse.up()
    await pause(p, 80)
  }
  const middle = async (locator) => {
    const box = await locator.boundingBox()
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
  await pause(p, 300)
  const before = await p.locator('.monitor').boundingBox()
  await record(p, '.monitor-panel')
  await p.click('.monitor-link')
  // The frame of the monitor is in sight on the way there.
  await p.waitForFunction(
    (width) => document.querySelector('.monitor').getBoundingClientRect().width > width,
    before.width * 1.2,
    { polling: 'raf' },
  )
  const passing = await p.locator('.monitor').boundingBox()
  assert(passing.width > before.width * 1.2 && passing.width < 1440, JSON.stringify(passing))
  await snap(p, 'monitor-zoom')
  await pause(p, 1500)
  // The screen then covers the view, one pixel of it on one pixel of the display.
  const panel = await p.locator('.monitor-panel').boundingBox()
  assert(panel.x <= 0 && panel.y <= 0, JSON.stringify(panel))
  assert(panel.x + panel.width >= 1440 && panel.y + panel.height >= 900, JSON.stringify(panel))
  near(
    await p.locator('.desktop').boundingBox(),
    { x: 0, y: 0, width: 1440, height: 900 },
    0.3,
    'Desktop',
  )
  assert.equal(await p.locator('.portfolio').count(), 0)
  assert.deepEqual(await p.locator('.desk-icons li').allInnerTexts(), [
    'Lead Finder',
    'Creative Websites',
  ])
  await snap(p, 'monitor-home')

  // The showcase is open, with the only project and so without a sidebar.
  await front()
  await hash('#projects/' + lead)
  await p.waitForFunction(() => document.activeElement.matches('.project h2'))
  assert.equal(await p.locator('.project').count(), 1)
  assert.equal(await p.locator('.project-list').count(), 0)
  assert.equal(await win.locator('a, video').count(), 0)
  assert.equal(await win.locator('.project h2').innerText(), 'Lead Finder')
  assert.equal(await win.locator('.project h3').innerText(), 'My contribution')
  const pictures = win.locator('.stills img')
  assert(await pictures.evaluateAll((all) => all.every((img) => img.complete && img.naturalWidth)))
  const picture = await pictures.first().boundingBox()
  assert(picture.width > 640, 'Preview ' + picture.width)
  await button(p, 'Firm Outreach').click()
  // The picture opens full size, and Escape closes only that.
  await button(p, 'Enlarge picture').click()
  await p.locator('.lightbox[open] img').waitFor()
  await snap(p, 'showcase-enlarged')
  await p.keyboard.press('Escape')
  await p.locator('.lightbox').waitFor({ state: 'detached' })
  assert.match(p.url(), /#projects/)
  await pause(p, 600)
  near(await pictures.last().boundingBox(), picture, 1, 'Second preview')
  await snap(p, 'monitor-windows')

  // Minimize it to reveal the desktop, open it from its icon.
  await button(p, 'Minimize projects').click()
  await win.waitFor({ state: 'hidden' })
  await hash('#projects')
  await p.waitForFunction(() => document.activeElement.matches('[data-task="projects"]'))
  await pause(p, 350)
  await snap(p, 'monitor-desktop')
  await icon(lead).click()
  await front()
  await hash('#projects/' + lead)
  await pause(p, 400)

  // Drag by the title bar, resize by a corner and by an edge.
  let box = await win.boundingBox()
  await drag([box.x + 200, box.y + 20], -90, -12)
  near(await win.boundingBox(), { ...box, x: box.x - 90, y: box.y - 12 }, 1, 'Dragged window')
  box = await win.boundingBox()
  await drag([box.x + box.width, box.y + box.height], -60, -70)
  near(
    await win.boundingBox(),
    { ...box, width: box.width - 60, height: box.height - 70 },
    1,
    'Resized window',
  )
  box = await win.boundingBox()
  await drag([box.x, box.y + 200], 2000, 0)
  const least = await win.boundingBox()
  assert(Math.abs(least.width - 380) < 1, 'Least width ' + least.width)
  assert(Math.abs(least.x + least.width - box.x - box.width) < 1)
  await snap(p, 'monitor-narrow')
  await drag([least.x + 150, least.y + 20], 0, -900)
  assert((await win.boundingBox()).y > 70, 'Window under the header')

  // Maximize and restore, by button and by title bar.
  box = await win.boundingBox()
  await button(p, 'Maximize projects').click()
  await pause(p, 80)
  near(await win.boundingBox(), { x: 0, y: 81, width: 956.2, height: 763 }, 1, 'Maximized')
  await snap(p, 'monitor-full')
  await p.mouse.dblclick(500, 100)
  await pause(p, 80)
  near(await win.boundingBox(), box, 1, 'Restored window')

  // Minimize into the taskbar and return from it.
  await button(p, 'Minimize projects').click()
  await win.waitFor({ state: 'hidden' })
  await hash('#projects')
  await task.click()
  await front()
  await pause(p, 400)
  near(await win.boundingBox(), box, 1, 'Returned window')
  await task.click()
  await win.waitFor({ state: 'hidden' })
  await task.click()
  await front()
  await button(p, 'Close projects').click()
  await win.waitFor({ state: 'hidden' })
  await hash('#projects')

  // Icons select, and move without opening anything.
  const at = await middle(icon(lead))
  await drag(at, 260, 120)
  const moved = await middle(icon(lead))
  assert(Math.hypot(moved[0] - at[0] - 260, moved[1] - at[1] - 120) < 1.5, 'Moved icon ' + moved)
  assert(!(await win.isVisible()))
  assert.equal(await icon(lead).getAttribute('data-selected'), 'true')
  await p.mouse.click(1200, 400)
  assert.equal(await p.locator('[data-selected]').count(), 0)
  await icon(lead).focus()
  await p.keyboard.press('Enter')
  await front()

  // Escape leaves the desk.
  assert.deepEqual(
    await p.evaluate(() =>
      [...document.querySelectorAll('html,body,main,.showroom,.architecture,.monitor-panel')]
        .map((el) => el.scrollTop + el.scrollLeft)
        .filter(Boolean),
    ),
    [],
  )
  await p.keyboard.press('Escape')
  await p.waitForSelector('main:not([data-page])')
  await pause(p, 1600)
  await p.waitForFunction(() => document.activeElement.matches('.monitor-link'))
  await p.mouse.move(700, 880)
  await pause(p, 500)
  near(await p.locator('.monitor').boundingBox(), before, 1.5, 'Returned monitor')
  continuous(await trail(p), 'Monitor zoom')
  // Turn back part way, then use the header from inside.
  await p.click('.monitor-link')
  await pause(p, 450)
  await p.keyboard.press('Escape')
  await pause(p, 1600)
  near(await p.locator('.monitor').boundingBox(), before, 1.5, 'Interrupted monitor')
  await p.click('nav a[href="#projects"]')
  await pause(p, 1500)
  await p.click('nav a[href="#contact"]')
  await p.waitForSelector('main[data-page=contact]')
  await p.click('nav a[href="#projects"]')
  await pause(p, 1500)
  await p.click('.back')
  await p.waitForSelector('main:not([data-page])')
  // A shared address opens the project.
  await p.goto(url + '#projects/' + lead)
  await p.reload()
  await front()
  await p.close()

  const small = await open({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  await arrived(small)
  await small.evaluate(() => (location.hash = '#projects'))
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1920, 1080],
  ]) {
    await small.setViewportSize({ width, height })
    await pause(small, 1500)
    await small.locator('[data-icon="lead-finder"]').evaluate((el) => el.click())
    await small.locator('.window[data-front]').waitFor()
    await pause(small, 450)
    await fits(small, '.window, .window-bar button')
    const still = await small.locator('.stills').boundingBox()
    assert(
      still.width > 270 && Math.abs(still.width / still.height - 1.6) < 0.02,
      width + JSON.stringify(still),
    )
    const sizes = await small.locator('.window :is(h2, h3, p, .picks button)').evaluateAll((all) =>
      all.map((el) => {
        const ui = el.closest('.desktop')
        const scale = ui.getBoundingClientRect().width / ui.offsetWidth
        return parseFloat(getComputedStyle(el).fontSize) * scale
      }),
    )
    assert(Math.min(...sizes) > 13.4, width + ' text ' + sizes)
    await snap(small, 'monitor-window-' + width)
    await button(small, 'Close projects').tap()
    await small.locator('.window').waitFor({ state: 'hidden' })
    await fits(small, '.desktop :is(.desk-icons button, .tasks button, .desk-clock)')
    await snap(small, 'monitor-' + width)
  }
  await small.close()
}
// Two more projects that exist only in this test, one with a walkthrough.
async function showcase() {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  latest = p
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(e.message))
  // Two seconds of changing color.
  const film = await readFile(new URL('test-film.webm', import.meta.url))
  await p.route('**/test-film.webm', (route) =>
    route.fulfill({ contentType: 'video/webm', body: film }),
  )
  const extra = ['One', 'Two'].map((name, n) => ({
    id: 'test-' + n,
    name: 'Test ' + name,
    icon: '/projects/lead-finder.png',
    description: 'Description ' + name,
    contribution: 'Contribution ' + name,
    previews: [
      {
        src: '/projects/lead-finder-outreach.webp',
        alt: 'A test',
        caption: 'Test',
        ...(n && { video: '/projects/test-film.webm' }),
      },
    ],
  }))
  let patched = 0
  await p.route(/\/(assets\/index-.*\.js|src\/projects\.ts)/, async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(
      /\[\s*\{\s*id: ?["'`]lead-finder["'`]/,
      (found) => {
        patched++
        return '[' + JSON.stringify(extra).slice(1, -1) + ',' + found.slice(1)
      },
    )
    await route.fulfill({ response, body })
  })
  await p.goto(url + '#projects/lead-finder')
  await p.waitForSelector('.window[data-front]')
  assert.equal(patched, 1)
  const items = p.locator('.project-list button')
  assert.deepEqual(await items.allInnerTexts(), ['Test One', 'Test Two', 'Lead Finder'])
  assert.equal(await p.locator('.desk-icons button').count(), 4)
  const shown = p.locator('.project:not([data-away])')
  const chosen = async (name) => {
    assert.equal(await p.locator('.project-list [aria-current]').innerText(), name)
    assert.equal(await shown.locator('h2').innerText(), name)
  }
  await chosen('Lead Finder')
  await pause(p, 1500)
  await snap(p, 'showcase-many')
  // Both projects are in sight part way through a change.
  const frames = await items.nth(1).evaluate(async (el) => {
    el.click()
    const seen = []
    for (let end = performance.now() + 700; performance.now() < end;) {
      await new Promise(requestAnimationFrame)
      const all = [...document.querySelectorAll('.project')]
      seen.push(all.map((one) => +getComputedStyle(one).opacity))
    }
    return seen
  })
  assert(
    frames.some((all) => all.length === 2 && all.every((o) => o > 0 && o < 1)),
    'Change ' + JSON.stringify(frames),
  )
  assert.deepEqual(frames.at(-1).sort(), [0, 1])
  await p.waitForFunction(() => location.hash === '#projects/test-1')
  await chosen('Test Two')
  await pause(p, 600)
  const video = shown.locator('video')
  // It waits for the visitor, and stops when it is put away.
  assert(await video.evaluate((el) => el.paused && el.controls && el.preload === 'none'))
  await video.evaluate((el) => el.play())
  await pause(p, 300)
  assert(await video.evaluate((el) => !el.paused && el.currentTime > 0))
  await snap(p, 'showcase-video')
  await button(p, 'Minimize projects').click()
  await pause(p, 100)
  assert(await video.evaluate((el) => el.paused), 'The video plays on while minimized')
  await p.locator('[data-icon="test-0"]').click()
  await chosen('Test One')
  assert.equal(await p.locator('video').count(), 0)
  for (const [width, height] of [
    [1366, 650],
    [1024, 768],
    [390, 844],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height })
    await pause(p, 700)
    await fits(
      p,
      '.window, .project-list, .project-list [aria-current], .project:not([data-away]) h2',
    )
    await snap(p, 'showcase-many-' + width)
  }
  await p.close()
}
// The gallery, with a website of the tests' own beside the real ones.
async function websites() {
  const extra = [
    { id: 'one', liveUrl: 'https://example.com/', status: 'live' },
    { id: 'later', status: 'coming-soon' },
  ].map((site) => ({
    name: 'Site ' + site.id,
    description: 'About ' + site.id,
    category: 'Test',
    ...site,
  }))
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  latest = p
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.context().route('https://example.com/', (route) => route.fulfill({ body: 'One' }))
  let patched = 0
  await p.route(/\/(assets\/index-.*\.js|src\/websites\.ts)/, async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(
      /\[\s*\{\s*id: ?["'`]off-season["'`]/,
      (found) => {
        patched++
        return '[' + JSON.stringify(extra).slice(1, -1) + ',' + found.slice(1)
      },
    )
    await route.fulfill({ response, body })
  })
  await p.goto(url + '#projects/websites', { timeout: 40000 })
  await p.locator('.ready').waitFor({ timeout: 40000 })
  assert.equal(patched, 1)
  await p.locator('.site-card').first().waitFor()
  await pause(p, 1500)
  assert.deepEqual(await p.locator('.site-card h3').allInnerTexts(), [
    ...extra.map(({ name }) => name),
    'OFF SEASON',
    'Huracán EVO: The Art of Motion',
  ])
  assert.equal(await p.locator('iframe').count(), 0)
  await snap(p, 'websites-gallery')
  // The whole card opens its site in a tab of its own.
  const [tab] = await Promise.all([
    p.waitForEvent('popup'),
    p.mouse.click(...(await center(p.locator('.site-card').first()))),
  ])
  await tab.waitForURL('https://example.com/')
  await tab.close()
  assert.match(p.url(), /#projects\/websites$/)
  assert.equal(await p.locator('[data-site="later"]').count(), 0)
  await button(p, 'Minimize websites').click()
  await at(p, '#projects/lead-finder')
  await p.click('[data-task="websites"]')
  await at(p, '#projects/websites')
  await button(p, 'Close websites').click()
  await p.waitForFunction(() => document.activeElement.dataset.icon === 'websites')
  await p.close()
}
const at = (p, want) => p.waitForFunction((want) => location.hash === want, want)
const center = async (locator) => {
  const box = await locator.boundingBox()
  return [box.x + box.width / 2, box.y + box.height / 2]
}
async function badges() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await arrived(p)
  await pause(p, 600)
  const names = [
    'Bloomberg Market Concepts',
    'Bloomberg Finance Fundamentals',
    'HubSpot Inbound Sales',
  ]
  const pins = p.locator('.board-badges a')
  assert.deepEqual(await pins.evaluateAll((all) => all.map((el) => el.ariaLabel)), names)
  // Small pins in a row on the cork, clear of the résumé.
  const board = await p.locator('.board').boundingBox()
  const paper = await p.locator('.paper').boundingBox()
  for (const pin of await p.locator('.board-badges .badge').all()) {
    const box = await pin.boundingBox()
    assert(box.width < board.width * 0.18, 'Pin ' + box.width)
    assert(box.x > board.x && box.x + box.width < board.x + board.width)
    assert(box.y > paper.y + paper.height && box.y + box.height < board.y + board.height)
  }
  const turn = () =>
    pins
      .last()
      .locator('.badge')
      .evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--turn')))
  assert.equal(await turn(), 0)
  await pins.last().hover()
  await pause(p, 1000)
  for (let i = 0; i < 10 && (await turn()) !== 75; i++) await pause(p, 100)
  assert.equal(await turn(), 75)
  assert.equal(
    await pins
      .last()
      .locator('.label')
      .evaluate((el) => getComputedStyle(el).opacity),
    '1',
  )
  await snap(p, 'badges-room')

  // The badge, the words and the light all belong to the open credential.
  const topics = [/economic indicators, currencies/, /risk and reward/, /identify, connect with/]
  const shown = async (i, line) => {
    await p.waitForFunction(
      (name) => document.querySelector('#page-title')?.textContent === name,
      names[i],
    )
    await pause(p, 1300)
    for (const part of ['scene', 'badge', 'words > div'])
      assert.deepEqual(
        await p
          .locator(
            '.credential-' + part.replace(' > div', '') + (part.includes('>') ? ' > div' : ''),
          )
          .evaluateAll((all) => all.map((el) => getComputedStyle(el).opacity)),
        names.map((_, n) => (n === i ? '1' : '0')),
      )
    const words = p.locator('.credential-words > [data-active=true]')
    assert.equal(await words.locator('strong').textContent(), names[i])
    assert.equal(await words.locator('span').textContent(), line)
    assert.match(await words.locator('p').textContent(), topics[i])
    assert.equal(await p.locator('.credential-count').textContent(), `0${i + 1} / 03`)
    const badge = await p.locator('.credential-badge[data-active=true] .badge').boundingBox()
    const title = await words.boundingBox()
    assert(badge.width > 200 && title.y > badge.y + badge.height, 'Badge ' + JSON.stringify(badge))
    const mark = await p.locator('.badge-mark').boundingBox()
    const mini = await p.locator('.badge-row a').nth(i).boundingBox()
    assert(Math.abs(mark.x - mini.x) < 1 && mark.y > mini.y + mini.height, 'Underline')
  }
  await pins.last().click()
  await p.waitForSelector('main[data-page=resume]')
  assert.equal(await p.evaluate(() => location.hash), '#resume/hubspot-inbound-sales')
  await shown(2, 'HubSpot Academy · August 2026')
  // The logos keep their proportions. No table and no other links.
  assert(
    await p.locator('.credential .badge-logo img').evaluateAll((all) =>
      all.every((img) => {
        const { offsetWidth: w, offsetHeight: h, naturalWidth, naturalHeight } = img
        return w > 20 && Math.abs(w / h / (naturalWidth / naturalHeight) - 1) < 0.12
      }),
    ),
  )
  assert.equal(await p.locator('.credential :is(dl, a:not(.badge-link))').count(), 0)
  await fits(
    p,
    '.credential :is(.badge-link, [data-active=true] :is(strong, span, p), .credential-count)',
  )
  await snap(p, 'badges-detail')
  const row = p.locator('.badge-row a')
  await row.first().click()
  await shown(0, 'Bloomberg · December 2026')
  await snap(p, 'badges-markets')
  await row.nth(1).click()
  await pause(p, 160)
  await snap(p, 'badges-turning')
  await row.first().click()
  await row.nth(1).click()
  await shown(1, 'Bloomberg · December 2026')
  await snap(p, 'badges-finance')
  await p.keyboard.press('Escape')
  await p.waitForSelector('main:not([data-page])')
  await p.waitForFunction(
    () => document.activeElement.matches('.board-badges a') && document.activeElement.ariaLabel,
  )
  await pause(p, 1300)
  // The board around the pins still opens the résumé.
  await p.mouse.click(board.x + board.width / 2, board.y + board.height / 3)
  await p.waitForFunction(() => location.hash === '#resume')
  await p.close()

  const small = await open({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  await arrived(small)
  await small.evaluate(() => (location.hash = '#resume/bloomberg-finance-fundamentals'))
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [1024, 768],
  ]) {
    await small.setViewportSize({ width, height })
    await pause(small, 900)
    const panel = small.locator('.portfolio:not(.leaving)')
    await fits(
      small,
      '.credential :is(.badge-link, .credential-count, .credential-words [data-active=true])',
    )
    await panel.locator('.badge-row a').last().tap()
    await small.waitForFunction(() => location.hash === '#resume/hubspot-inbound-sales')
    await pause(small, 500)
    await snap(small, 'badges-' + width)
    await small.locator('.portfolio:not(.leaving) .badge-row a').nth(1).tap()
    await small.waitForFunction(() => location.hash.endsWith('finance-fundamentals'))
  }
  await small.close()
}
async function shelves() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await scene(p, 'studio')

  // Arrange the shelves by dragging and by sorting.
  await button(p, 'Explore closet').click()
  await scene(p, 'closet')
  await pause(p, 200)
  const middle = async (i) => {
    const box = await shoe(p, i).boundingBox()
    return [box.x + box.width / 2, box.y + box.height * 0.7]
  }
  const places = await Promise.all([0, 1, 2, 3, 4, 5].map(middle))
  const drag = async (from, to) => {
    await p.mouse.move(...from)
    await p.mouse.down()
    await p.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 6 })
    await p.mouse.move(...to, { steps: 6 })
  }
  const at = async (i, slot) => {
    const [x, y] = await middle(i)
    assert(
      Math.hypot(x - places[slot][0], y - places[slot][1]) < 2,
      `Shoe ${i} not in slot ${slot}`,
    )
  }
  await drag(places[0], places[3])
  await pause(p, 250)
  await snap(p, 'motion-drag')
  await p.mouse.up()
  await pause(p, 700)
  await scene(p, 'closet')
  await at(0, 3)
  await at(3, 0)
  await drag(places[3], places[4])
  await p.keyboard.press('Escape')
  await p.mouse.up()
  await pause(p, 700)
  await scene(p, 'closet')
  await at(0, 3)
  // A moved sneaker opens from, and returns to, its new compartment.
  await p.mouse.click(...places[3])
  await inspectReady(p)
  assert.equal(await inspected(p).getAttribute('src'), '/photos/luka.webp')
  await p.keyboard.press('Escape')
  await scene(p, 'closet')
  await p.reload()
  await scene(p, 'studio')
  await button(p, 'Explore closet').click()
  await scene(p, 'closet')
  await at(0, 3)
  await p.click('.arrange')
  await pause(p, 700)
  for (let i = 0; i < 6; i++) await at(i, i)
  await p.click('.arrange')
  await pause(p, 700)
  await snap(p, 'motion-color')
  assert.notDeepEqual(await Promise.all([0, 1, 2, 3, 4, 5].map(middle)), places)
  // Leave and turn back at once.
  await p.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    requestAnimationFrame(() => document.querySelector('.cabinet').click())
  })
  await pause(p, 400)
  await scene(p, 'closet')
  await p.close()
}
try {
  if (run('about')) await about()
  if (run('entrance')) await entrance()
  if (run('journal')) await journal()
  if (run('gallery')) await gallery()
  if (run('monitor')) await monitor()
  if (run('showcase')) await showcase()
  if (run('websites')) await websites()
  if (run('badges')) await badges()
  if (run('desktop')) await desktop()
  if (run('phone')) await phoneTour()
  if (run('flick')) await flickTour()
  if (run('phone') && run('flick'))
    console.log(
      'Touch swipes, dots, buttons, focus, reduced motion and six responsive layouts passed.',
    )
  if (run('motion')) await motion()
  if (run('objects')) await objects()
  if (run('navigation')) await navigation()
  if (run('shelves')) await shelves()
  assert.deepEqual(errors, [])
  console.log((only ?? 'All sections') + ': no console, page or HTTP errors.')
} catch (error) {
  // Say what the room was doing when the check failed.
  const state = await latest
    ?.evaluate(async () => {
      let frames = 0
      let counting = true
      const count = () => counting && (frames++, requestAnimationFrame(count))
      count()
      await new Promise((resolve) => setTimeout(resolve, 1000))
      counting = false
      const world = document.querySelector('.world').style
      return {
        ...document.querySelector('main').dataset,
        framesPerSecond: frames,
        hidden: document.hidden,
        room: world.getPropertyValue('--room'),
        camera: world.transform,
      }
    })
    .catch(() => 'page unavailable')
  console.log(error.message)
  console.log('Failed while', state, errors)
  await snap(latest, 'failure-' + (only ?? 'all')).catch(() => {})
  throw error
} finally {
  await browser.close()
  await server?.close()
}
