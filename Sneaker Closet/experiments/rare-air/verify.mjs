import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({
  cacheDir: 'node_modules/.vite-tests',
  server: { host: '127.0.0.1', port: 5190 },
})
await server.listen()
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const errors = []
const open = async (options, fixtureCount = 0) => {
  const page = await browser.newPage(options)
  page.setDefaultTimeout(5500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().endsWith('.glb')) errors.push('Unexpected 3D request')
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  // Test additional inventory only in this browser context, reusing our real photos.
  if (fixtureCount)
    await page.route('**/src/collection.ts*', async (route) => {
      const response = await route.fetch()
      const body =
        (await response.text()) +
        '\n' +
        `
      const fixture = collection[0]
      fixture.shelfViews = []
      for(let i = 1; i < ${fixtureCount}; i++) {
        const image = fixture.images[[0,2,4,1,3,5][i]]
        collection.push({id:'test-'+i, name:'Fixture '+i, colorway:'Test '+i, images: [image]})
      }
    `
      await route.fulfill({ response, body })
    })
  await page.goto(url)
  await page.locator('.ready').waitFor()
  await page.evaluate(() => Promise.all([...document.images].map((im) => im.decode())))
  return page
}
const button = (p, name) => p.getByRole('button', { name, exact: true })
const state = (p, m) => p.locator('[data-mode="' + m + '"]').waitFor()
const image = (p) =>
  p.locator('[data-mode=shelf] .display[data-center] img, .slide[aria-hidden=false] img')
async function snap(p, label) {
  await p.screenshot({ path: '.review/photos/' + label + '.png' })
}
async function layout(p) {
  const bad = await p.evaluate(() =>
    [...document.querySelectorAll('header button,footer button,h1,section p')]
      .filter((n) => {
        const r = n.getBoundingClientRect()
        return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight
      })
      .map((n) => n.textContent),
  )
  assert.deepEqual(bad, [], 'Controls must stay on screen')
}
const scale = (p) => p.locator('.stage').evaluate((el) => Number(el.dataset.zoom))
async function settled(p, file) {
  await p.locator('.track[data-settled] [data-center] img[data-file="' + file + '"]').waitFor()
  await state(p, 'shelf')
  const box = await image(p).boundingBox()
  assert(Math.abs(box.x + box.width / 2 - p.viewportSize().width / 2) < 1)
}
async function browse() {
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await p.waitForTimeout(1350)
  await settled(p, 'side')
  assert.equal(await p.locator('nav').count(), 0)
  await p.mouse.move(810, 432)
  await p.mouse.down()
  await p.mouse.move(495, 432, { steps: 8 })
  await snap(p, 'mid-drag')
  await p.mouse.up()
  await settled(p, 'pair')
  await snap(p, 'pair-shelf')
  assert.match(await p.locator('.eyebrow').innerText(), /01 \/ 01/)
  await image(p).click()
  await state(p, 'inspect')
  assert.equal(await button(p, 'Pair').getAttribute('aria-pressed'), 'true')
  await button(p, 'Return to closet').click()
  await state(p, 'shelf')
  await settled(p, 'pair')
  await button(p, 'Next view').click()
  await settled(p, 'heel')
  await p.keyboard.press('ArrowRight')
  await settled(p, 'side')
  await p.keyboard.press('ArrowLeft')
  await settled(p, 'heel')
  await p.mouse.click(1350, 450)
  await settled(p, 'side')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(180)
    await layout(p)
    await snap(p, 'browse-' + width)
  }
  await p.close()
  console.log(
    'Browsing OK. Drag, snap, inspection and return from pair view, arrows, wrap, preview click and responsive layouts.',
  )

  for (const count of [1, 2, 6]) {
    const test = await open(
      { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' },
      count,
    )
    if (count === 1) {
      assert.equal(await test.locator('.switcher').count(), 0)
      await test.keyboard.press('ArrowLeft')
      await settled(test, 'side')
    } else {
      await button(test, 'Next sneaker').click()
      await settled(test, 'pair')
      assert.equal(await test.locator('h1').innerText(), 'Fixture 1')
      assert.match(await test.locator('.progress').innerText(), new RegExp('02 / 0' + count))
      await button(test, 'Inspect sneaker').click()
      await state(test, 'inspect')
      assert.equal(await test.locator('.slide').count(), 1)
      await test.keyboard.press('ArrowRight')
      await test.keyboard.press('Escape')
      await state(test, 'shelf')
      await settled(test, 'pair')
      for (let i = 1; i < count; i++) await test.keyboard.press('ArrowRight')
      await settled(test, 'side')
      await button(test, 'Previous sneaker').click()
      await settled(test, count === 2 ? 'pair' : 'sole')
    }
    await test.close()
  }
  console.log(
    'Collection fixtures OK. One cover, two and six sneakers, wraparound and isolated galleries.',
  )
}
try {
  await browse()
  const p = await open({ viewport: { width: 1440, height: 900 } })
  await p.waitForTimeout(1450)
  const shelf = await image(p).boundingBox()
  await snap(p, 'shelf')
  await image(p).click()
  await state(p, 'pulling')
  await p.waitForTimeout(440)
  await snap(p, 'lift')
  await state(p, 'inspect')
  assert((await image(p).boundingBox()).width > shelf.width)
  for (const [v, features] of Object.entries({
    Side: ['Swoosh', 'Blue laces', 'Green toe box', 'Cream midsole'],
    Opposite: ['Swoosh', 'Blue laces', 'Green toe box', 'Cream midsole'],
    Pair: ['Green toe box', 'Blue laces', 'Swoosh', 'Cream midsole'],
    Top: ['Blue laces', 'Green toe box'],
    Heel: ['Heel embroidery', 'Cream midsole'],
    Sole: ['Outsole tread'],
    Detail: ['Blue laces', 'Swoosh', 'Green toe box'],
    Stitching: ['Heel embroidery', 'Cream midsole', 'Outsole tread'],
  })) {
    await button(p, v).click()
    await p.waitForTimeout(600)
    assert.equal(await button(p, v).getAttribute('aria-pressed'), 'true')
    assert.deepEqual(
      await p.locator('.pins button').evaluateAll((ns) => ns.map((n) => n.ariaLabel)),
      features,
    )
    await layout(p)
    await snap(p, v)
    const feature = features[0]
    await button(p, feature).click()
    await p.getByRole('heading', { name: feature }).waitFor()
    await p.waitForTimeout(550)
    assert((await scale(p)) > 1.5)
    await layout(p)
    await snap(p, v + '-pin')
    await button(p, 'Close detail').click()
  }
  await button(p, 'Side').click()
  await p.waitForTimeout(600)
  await p.mouse.move(740, 388)
  await p.mouse.wheel(0, -300)
  await p.waitForTimeout(540)
  assert((await scale(p)) > 1.5)
  const zoomed = await image(p).boundingBox()
  await p.mouse.down()
  await p.mouse.move(915, 460, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(450)
  const pan = await image(p).boundingBox()
  assert(pan.x - zoomed.x > 110 && pan.y - zoomed.y > 40)
  await snap(p, 'pan')
  await button(p, 'Reset view').click()
  await p.waitForTimeout(630)
  assert.equal(await scale(p), 1)
  await p.keyboard.press('ArrowRight')
  await p.waitForTimeout(560)
  assert.equal(await button(p, 'Opposite').getAttribute('aria-pressed'), 'true')
  await button(p, 'Cream midsole').click()
  await p.waitForTimeout(470)
  await button(p, 'Return to closet').click()
  await state(p, 'returning')
  await state(p, 'shelf')
  await p.waitForTimeout(920)
  await snap(p, 'return')
  assert.equal((await image(p).boundingBox()).width, shelf.width)
  await button(p, 'Inspect sneaker').click()
  await state(p, 'inspect')
  await button(p, 'Zoom in').click()
  await p.waitForTimeout(370)
  assert((await scale(p)) > 1.2)
  await p.keyboard.press('Escape')
  await state(p, 'shelf')
  await p.close()
  console.log(
    'Desktop OK. Eight views, pin visibility and focus, zoom, pan, reset, keyboard, selection and return.',
  )
  const phone = await open({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  await snap(phone, 'mobile')
  const cdp = await phone.context().newCDPSession(phone)
  const dispatch = (type, ...points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  await dispatch('touchStart', [305, 420])
  await dispatch('touchMove', [238, 422])
  await dispatch('touchMove', [137, 424])
  await dispatch('touchEnd')
  await settled(phone, 'pair')
  await button(phone, 'Previous view').tap()
  await settled(phone, 'side')
  await button(phone, 'Inspect sneaker').tap()
  await state(phone, 'inspect')
  await snap(phone, 'mobile-inspect')
  await dispatch('touchStart', [129, 329], [233, 311])
  await dispatch('touchMove', [88, 314], [278, 335])
  await dispatch('touchEnd')
  await phone.waitForTimeout(280)
  assert((await scale(phone)) > 1.5)
  const original = await image(phone).boundingBox()
  await dispatch('touchStart', [120, 299])
  await dispatch('touchMove', [204, 336])
  await dispatch('touchEnd')
  await phone.waitForTimeout(200)
  assert((await image(phone).boundingBox()).x - original.x > 50)
  await button(phone, 'Reset view').tap()
  await button(phone, 'Top').tap()
  await button(phone, 'Blue laces').tap()
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1280, 720],
  ]) {
    await phone.setViewportSize({ width, height })
    await phone.waitForTimeout(260)
    await layout(phone)
    await snap(phone, 'mobile-' + width)
  }
  await button(phone, 'Return to closet').tap()
  await state(phone, 'shelf')
  await phone.close()
  assert.deepEqual(errors, [])
  console.log(
    'Touch OK. Pinch, drag, reset, callouts, mobile return, reduced motion and six responsive layouts.',
  )
} finally {
  await browser.close()
  await server.close()
}
