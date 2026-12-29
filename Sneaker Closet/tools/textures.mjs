// Compresses the large pictures of the room from assets/textures/ into
// public/studio/. Run npm run textures after changing one of them.
import { chromium } from 'playwright-core'
import { readdir, readFile, writeFile } from 'node:fs/promises'

const from = 'assets/textures/'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const page = await browser.newPage()
for (const file of await readdir(from)) {
  const original = await readFile(from + file)
  const { data, off } = await page.evaluate(
    async (src) => {
      const load = async (src) => {
        const image = Object.assign(new Image(), { src })
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        const pen = canvas.getContext('2d', { willReadFrequently: true })
        pen.drawImage(image, 0, 0)
        const data = canvas.toDataURL('image/webp', 0.95)
        // Compare what shows: clear pixels keep a color that nobody sees.
        pen.globalCompositeOperation = 'destination-over'
        pen.fillStyle = '#444'
        pen.fillRect(0, 0, canvas.width, canvas.height)
        return { data, pixels: pen.getImageData(0, 0, canvas.width, canvas.height).data }
      }
      const before = await load(src)
      const after = await load(before.data)
      let sum = 0
      before.pixels.forEach((value, i) => (sum += (value - after.pixels[i]) ** 2))
      return { data: before.data, off: Math.sqrt(sum / before.pixels.length) }
    },
    'data:image/png;base64,' + original.toString('base64'),
  )
  const small = Buffer.from(data.split(',')[1], 'base64')
  await writeFile('public/studio/' + file.replace('.png', '.webp'), small)
  const size = (bytes) => Math.round(bytes / 1024) + ' KB'
  console.log(
    `${file}: ${size(original.length)} to ${size(small.length)}, off by ${off.toFixed(2)} of 255`,
  )
}
await browser.close()
