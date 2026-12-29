import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  cacheDir: 'node_modules/.vite-tests',
  server: { host: '127.0.0.1', port: 5190 },
})
await server.listen()
const base = server.resolvedUrls.local[0]
const errors = []
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const start = async (options = {}) => {
  const page = await browser.newPage(options)
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  return page
}
const mode = async (page, value) => page.locator('[data-mode="' + value + '"]').waitFor()
const button = (page, name) => page.getByRole('button', { name, exact: true })
const snap = (page, key) => page.screenshot({ path: '.review/' + key + '.png' })
const pins = (page) =>
  page.locator('.pins button:visible').evaluateAll((nodes) =>
    nodes.map((n) => {
      const { x, y } = n.getBoundingClientRect()
      return [n.ariaLabel, Math.round(x), Math.round(y)]
    }),
  )
async function layout(page) {
  assert(
    await page.evaluate(() => {
      const visible = Array.from(
        document.querySelectorAll('header button,footer button,h1,section p'),
      )
      return visible.every((n) => {
        const r = n.getBoundingClientRect()
        return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
      })
    }),
    'Controls overflow the viewport',
  )
}

try {
  const page = await start({ viewport: { width: 1440, height: 900 } })
  await page.goto(base)
  await mode(page, 'shelf')
  await page.waitForTimeout(1900)
  await snap(page, 'desktop')
  await page.mouse.move(715, 450)
  await page.locator('canvas[data-hover]').waitFor()
  await page.mouse.click(715, 450)
  await mode(page, 'inspect')
  await page.locator('.pins button:visible').first().waitFor()
  const original = await pins(page)
  assert.equal(original.length, 4)
  await snap(page, 'inspection')
  await page.mouse.move(715, 440)
  await page.mouse.down()
  await page.mouse.move(1020, 485, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(700)
  assert.notDeepEqual(await pins(page), original)
  await snap(page, 'inner')
  await button(page, 'Reset view').click()
  await page.waitForTimeout(1500)
  const reset = await pins(page)
  assert.equal(reset.length, original.length)
  await page.mouse.move(735, 445)
  await page.mouse.wheel(0, -220)
  await page.waitForTimeout(1000)
  assert.notDeepEqual(await pins(page), reset)
  await button(page, 'Reset view').click()
  await page.waitForTimeout(1200)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('r')
  await page.waitForTimeout(950)
  await button(page, 'Perforated toe box').click()
  for (const [i, title] of [
    'Perforated toe box',
    'Laces & tongue',
    'Side panels & Swoosh',
    'Cream midsole',
    'Outsole & tread',
  ].entries()) {
    if (i) await button(page, 'Next detail').click()
    await page.getByRole('heading', { name: title }).waitFor()
    await page.waitForTimeout(1300)
    await layout(page)
    await snap(page, 'detail-' + i)
    assert(
      (await pins(page)).some((p) => p[0] === title),
      'Occluded active pin for ' + title,
    )
  }
  assert(!(await pins(page)).some((p) => p[0] === 'Perforated toe box'))
  await button(page, 'Close detail').click()
  await button(page, 'Return to closet').click()
  await mode(page, 'shelf')
  console.log('Desktop flow, five hotspots, occlusion, zoom, rotation and return passed')
  await button(page, 'Inspect sneaker').click()
  await mode(page, 'inspect')
  await page.keyboard.press('Escape')
  await mode(page, 'shelf')
  await page.close()

  const phone = await start({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  await phone.route('**/featured-sneaker.glb', (r) =>
    r.fulfill({ contentType: 'model/gltf-binary', body: 'invalid model' }),
  )
  await phone.goto(base)
  await mode(phone, 'shelf')
  await phone.waitForTimeout(600)
  await snap(phone, 'mobile')
  await phone.touchscreen.tap(195, 422)
  await mode(phone, 'inspect')
  await phone.locator('.pins button:visible').first().waitFor()
  const cdp = await phone.context().newCDPSession(phone)
  const dispatch = (type, ...points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  const before = await pins(phone)
  await dispatch('touchStart', [158, 422])
  await dispatch('touchMove', [245, 438])
  await dispatch('touchEnd')
  await phone.waitForTimeout(300)
  const rotated = await pins(phone)
  assert.notDeepEqual(before, rotated)
  await dispatch('touchStart', [145, 412], [245, 442])
  await dispatch('touchMove', [112, 392], [278, 462])
  await dispatch('touchEnd')
  await phone.waitForTimeout(350)
  assert.notDeepEqual(await pins(phone), rotated)
  await button(phone, 'Reset view').tap()
  await phone.waitForTimeout(500)
  await button(phone, 'Laces & tongue').tap()
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [768, 1024],
    [1024, 768],
  ]) {
    await phone.setViewportSize({ width, height })
    await phone.waitForTimeout(400)
    await layout(phone)
    await snap(phone, 'test-' + width)
  }
  await button(phone, 'Return to closet').tap()
  await mode(phone, 'shelf')
  await phone.close()
  console.log('Touch gestures, responsive layouts, reduced motion and invalid primary asset passed')

  const replacement = await start({ reducedMotion: 'reduce' })
  let fallback = false
  await replacement.route('**/featured-sneaker.glb', (r) =>
    r.fulfill({ contentType: 'model/gltf-binary', path: 'public/assets/reference-study.glb' }),
  )
  replacement.on('request', (r) => {
    if (r.url().endsWith('reference-study.glb')) fallback = true
  })
  await replacement.goto(base)
  await mode(replacement, 'shelf')
  assert(!fallback, 'Unexpected fallback with valid primary model')
  await button(replacement, 'Inspect sneaker').click()
  await mode(replacement, 'inspect')
  await replacement.close()
  const none = await start()
  await none.route('**/*.glb', (r) =>
    r.fulfill({ contentType: 'model/gltf-binary', body: 'broken' }),
  )
  await none.goto(base)
  await mode(none, 'error')
  await none.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await none.reload()
  await mode(none, 'unsupported')
  assert.deepEqual(errors, [])
  console.log('Replacement, unusable models and WebGL fallback passed')
} finally {
  await browser.close()
  await server.close()
}
