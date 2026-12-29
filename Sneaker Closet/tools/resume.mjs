// Draws the résumé for the bulletin board and the reader. Replace
// resume/resume.pdf and run npm run resume. The PDF itself stays off the site.
import { chromium } from 'playwright-core'
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'

const pdf = await readFile('resume/resume.pdf')
const hash = createHash('sha256').update(pdf).digest('hex').slice(0, 10)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const page = await browser.newPage()
page.on('pageerror', (error) => console.error(error.message))
const library = 'node_modules/pdfjs-dist/'
await page.route('http://resume.local/**', async (route) => {
  const path = new URL(route.request().url()).pathname.slice(1)
  if (!path) return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
  if (path === 'resume.pdf') return route.fulfill({ contentType: 'application/pdf', body: pdf })
  const contentType = path.endsWith('.mjs') ? 'text/javascript' : 'application/octet-stream'
  return route.fulfill({ contentType, body: await readFile(library + path) })
})
await page.goto('http://resume.local/')
const pages = await page.evaluate(async () => {
  const { getDocument, GlobalWorkerOptions } = await import('/build/pdf.mjs')
  GlobalWorkerOptions.workerSrc = '/build/pdf.worker.mjs'
  const file = await getDocument({
    url: '/resume.pdf',
    standardFontDataUrl: '/standard_fonts/',
    cMapUrl: '/cmaps/',
    cMapPacked: true,
  }).promise
  const pages = []
  for (let n = 1; n <= file.numPages; n++) {
    const sheet = await file.getPage(n)
    const draw = async (width, quality) => {
      const viewport = sheet.getViewport({ scale: width / sheet.getViewport({ scale: 1 }).width })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      await sheet.render({ canvas, viewport, background: '#fff' }).promise
      return { url: canvas.toDataURL('image/webp', quality), height: canvas.height }
    }
    const large = await draw(1800, 0.72)
    const { items } = await sheet.getTextContent()
    pages.push({
      width: 1800,
      height: large.height,
      large: large.url,
      small: n === 1 && (await draw(360, 0.7)).url,
      // For screen readers and search engines.
      text: items
        .map(({ str, hasEOL }) => str + (hasEOL ? '\n' : ''))
        .join('')
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    })
  }
  return pages
})
await browser.close()

const folder = 'public/resume/'
await mkdir(folder, { recursive: true })
for (const name of await readdir(folder))
  if (/^(page-\d+|board)-\w+\.webp$/.test(name)) await rm(folder + name)
const save = async (name, url) => {
  await writeFile(folder + name, Buffer.from(url.split(',')[1], 'base64'))
  return '/resume/' + name
}
const resume = { source: hash, board: await save(`board-${hash}.webp`, pages[0].small), pages: [] }
for (const [i, { width, height, large, text }] of pages.entries())
  resume.pages.push({ src: await save(`page-${i + 1}-${hash}.webp`, large), width, height, text })
await writeFile('src/resume.json', JSON.stringify(resume, null, 2) + '\n')
console.log(`Résumé: ${pages.length} page${pages.length > 1 ? 's' : ''}.`)
