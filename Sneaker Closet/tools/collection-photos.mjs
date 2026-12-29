// Native photo coordinates. Clip only the backdrop, including the studio
// floor shadows. Keep the leather intact and export at the measured pixel dimensions.
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

// Paths trace the sole above the studio floor shadow. Top and side edges
// follow the white backdrop automatically, retaining enclosed white panels.
const sources = {
  'mocha-inspect': [
    'mocha-inspect.jpg',
    'M0 0H800V365 L771 368 Q760 383 741 386 Q706 397 638 408 Q539 426 391 426 L84 426 Q58 425 50 421 L48 411 H0Z',
    800,
  ],
  'royal-inspect': [
    'royal-inspect.jpg',
    'M0 0H800V390 L785 395 Q777 406 755 414 Q696 440 598 451 Q542 463 457 467 L157 464 Q37 464 15 454 H0Z',
    800,
  ],
  'freak-inspect': [
    'freak-inspect.jpg',
    'M0 0H800V390 L740 379 Q714 401 663 417 Q616 430 562 434 Q451 440 430 430 Q423 427 427 419 Q376 408 313 414 Q269 421 249 432 Q199 439 68 433 Q36 431 20 407 L11 389 H0Z',
    800,
  ],
  luka: [
    'luka-alt.jpg',
    'M0 0H1200V596 Q1194 631 1158 653 Q1098 698 1020 720 Q941 747 894 751 Q796 757 632 741 Q330 730 221 736 Q61 738 11 647 L0 627Z',
  ],
  freak: [
    'freak-single.jpg',
    'M0 0H1343V1020 L1297 1040 Q1293 1139 1150 1145 L981 1144 Q900 1144 836 1123 L796 1119 L795 1115 Q678 1104 596 1117 L602 1136 Q596 1147 477 1146 Q145 1146 32 980 L0 964Z',
  ],
  bred: ['bred-44.png'],
  royal: [
    'royal.jpg',
    'M0 0H1200V779 L1155 793 Q1139 809 958 815 L568 814 L326 800 Q90 780 49 721 L0 701Z',
  ],
  ko: ['ko-right.png'],
  mocha: [
    'mocha.jpg',
    'M0 0H1332V1105 L1290 1113 Q1287 1126 1140 1128 Q834 1140 520 1139 L365 1133 Q181 1108 55 1060 Q32 1046 27 1018 H0Z',
  ],
}
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const page = await browser.newPage()
mkdirSync('public/photos', { recursive: true })
for (const [name, [file, clip, clipWidth]] of Object.entries(sources)) {
  if (process.argv[2] && process.argv[2] !== name) continue
  const data = readFileSync('assets/references/' + file)
  const result = await page.evaluate(
    async ({ data, clip, clipWidth, name }) => {
      const image = new Image()
      image.src = data
      await image.decode()
      const canvas = document.createElement('canvas')
      const w = (canvas.width = image.width),
        h = (canvas.height = image.height)
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (clip) {
        const ratio = clipWidth ? w / clipWidth : 1
        ctx.scale(ratio, ratio)
        ctx.clip(new Path2D(clip))
        ctx.resetTransform()
      }
      ctx.drawImage(image, 0, 0)
      const raw = ctx.getImageData(0, 0, w, h)
      const pixels = raw.data
      // Remove only neutral background connected to the outside, then
      // contract the matte to exclude anti-aliased white edge pixels.
      // Nike's transparent inner profile includes a semitransparent floor shadow.
      if (name === 'ko')
        for (let p = 3; p < pixels.length; p += 4) {
          pixels[p] = Math.max(0, ((pixels[p] - 220) * 255) / 35)
        }
      if (clip) {
        const pending = new Uint32Array(w * h)
        let head = 0,
          tail = 0
        function visit(i) {
          const p = 4 * i
          const y = Math.floor(i / w),
            x = i % w
          // Only the light leather, foam and fabric need the higher cutoff.
          const light =
            (name === 'mocha' && (y > 800 || (x > 806 && x < 990))) ||
            (name === 'royal' && y > 650) ||
            (name === 'freak' && (y > 1000 || (x > 380 && x < 676))) ||
            (name === 'luka' && (y < 254 || y > 540))
          if (
            !pixels[p + 3] ||
            Math.min(pixels[p], pixels[p + 1], pixels[p + 2]) <
              (clipWidth
                ? name === 'mocha-inspect'
                  ? 239
                  : 246
                : light
                  ? 247
                  : name === 'mocha'
                    ? 212
                    : 162)
          )
            return
          pixels[p + 3] = 0
          pending[tail++] = i
        }
        for (let x = 0; x < w; x++) visit(x)
        if (name === 'luka') visit(w * 192 + 59) // opening in the heel loop

        while (head < tail) {
          const i = pending[head++]
          if (i >= w) visit(i - w)
          if (i < w * (h - 1)) visit(i + w)
          if (i % w) visit(i - 1)
          if (i % w < w - 1) visit(i + 1)
        }
      }
      const radius = name === 'bred' ? 5 : 1
      const mask = new Uint8ClampedArray(w * h)
      for (let i = 0; i < w * h; i++) mask[i] = pixels[4 * i + 3]
      for (let i = 0; i < w * h; i++) {
        if (!mask[i]) continue
        let alpha = mask[i]
        for (let r = 1; r <= radius; r++) {
          const stride = r * w
          alpha = Math.min(alpha, mask[i - stride], mask[i + stride], mask[i - r], mask[i + r])
        }
        pixels[i * 4 + 3] = alpha
      }
      // Discard isolated flecks outside the shoe. The seed lies inside
      // the body of each cutout, safely away from the laces and collar.
      const seed = Math.floor(h * 0.61) * w + Math.floor(w / 2)
      const connected = new Uint8Array(w * h)
      const queue = new Uint32Array(w * h)
      queue[0] = seed
      connected[seed] = 1
      let next = 0,
        end = 1
      while (next < end) {
        const i = queue[next++]
        for (const n of [i + 1, i - 1, i + w, i - w]) {
          if (!connected[n] && pixels[4 * n + 3]) {
            connected[n] = 1
            queue[end++] = n
          }
        }
      }
      for (let i = 0; i < w * h; i++) if (!connected[i]) pixels[4 * i + 3] = 0
      // Smooth the one-pixel stair steps left by thresholding.
      for (let i = 0; i < w * h; i++) mask[i] = pixels[4 * i + 3]
      for (let i = w + 1; i < w * (h - 1) - 1; i++) {
        pixels[i * 4 + 3] =
          (4 * mask[i] + mask[i - 1] + mask[i + 1] + mask[i - w] + mask[i + w]) / 8
      }
      let x0 = w,
        y0 = h,
        x1 = 0,
        y1 = 0
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (raw.data[4 * (y * w + x) + 3] > 0) {
            x0 = Math.min(x0, x)
            y0 = Math.min(y0, y)
            x1 = Math.max(x1, x)
            y1 = Math.max(y1, y)
          }
      canvas.width = x1 - x0 + 1
      canvas.height = y1 - y0 + 1
      ctx.putImageData(raw, -x0, -y0)
      return {
        width: canvas.width,
        height: canvas.height,
        bytes: canvas.toDataURL('image/webp', 0.985).split(',')[1],
      }
    },
    {
      name,
      clipWidth,
      data: 'data:image/' + file.split('.')[1] + ';base64,' + data.toString('base64'),
      clip,
    },
  )
  const { width, height, bytes } = result
  console.log(name, width, height)
  writeFileSync('public/photos/' + name + '.webp', Buffer.from(bytes, 'base64'))
}
await browser.close()
