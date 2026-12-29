// Native photo coordinates. Clip only the backdrop, including the studio
// floor shadows. Keep the leather intact and export at the measured pixel dimensions.
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const sources = {
  side: [
    'puffer-profile.jpeg',
    `M185 1406 Q185 1394 190 1392 Q182 1370 203 1363 L198 1316 Q205 1219 217 1127 L223 1124 Q225 1097 234 1082 Q236 1063 250 1066 Q259 1019 278 1013 Q272 999 285 992 Q291 990 316 1004 Q438 1075 537 1026 C510 979 581 906 624 831 Q634 820 651 833 C684 838 769 889 827 923 Q826 918 838 925 L868 939 L871 945 L909 960 Q920 955 956 971 L963 982 Q1025 1001 1077 1049 Q1097 1037 1134 1086 Q1150 1080 1189 1117 Q1230 1121 1244 1136 Q1257 1130 1285 1146 L1286 1149 C1398 1171 1450 1198 1663 1226 L1706 1236 Q1718 1234 1726 1245 Q1760 1260 1780 1330 Q1799 1336 1803 1359 L1814 1389 L1808 1411 Q1795 1449 1611 1490 C1479 1519 1328 1531 1111 1534 L851 1531 C568 1528 223 1531 195 1516 Q186 1494 185 1406Z`,
  ],
  opposite: [
    'news-7.jpeg',
    `M57 590 Q57 582 59 581 Q56 566 68 561 L65 531 L81 404 L84 403 L94 366 L101 364 Q110 335 123 328 Q122 308 143 321 C204 357 264 379 299 355 Q277 323 354 217 Q362 209 370 221 C399 226 464 266 488 286 Q508 284 528 306 L540 312 Q557 307 581 329 Q622 338 654 369 Q674 368 693 395 Q712 390 737 422 Q749 416 765 431 L795 443 L797 451 C873 474 964 490 1077 510 Q1106 512 1123 572 Q1136 574 1139 597 L1143 609 L1135 627 C1126 649 996 666 809 684 L679 689 L353 687 Q76 683 60 660 Z`,
  ],
  top: ['forty-3.png'],
  heel: ['forty-2.png'],
  sole: ['forty-4.png'],
  pair: ['forty-1.png'],
  detail: [
    'news-5.jpeg',
    `M0 970 L44 902 L46 879 L80 850 L85 819 L122 740 L127 718 L160 659 Q164 617 194 568 L201 538 Q201 511 235 442 L240 430 Q222 410 245 399 Q251 371 270 346 Q280 262 299 227 Q304 166 356 189 L378 197 L443 78 L469 51 Q472 22 507 0 L582 0 L634 18 L653 0 H899 L940 40 Q974 85 1009 163 Q1079 265 1106 342 Q1147 389 1186 519 Q1199 581 1164 640 Q1121 736 1051 840 Q995 931 949 1020 Q898 1120 846 1200 H0 Z`,
  ],
  stitching: [
    'news-6.jpeg',
    `M0 118 Q17 94 48 114 L224 211 Q329 183 471 65 Q556 -1 581 0 L635 0 L655 14 Q682 17 721 51 Q822 66 1014 390 L1037 439 Q1073 456 1158 623 C1198 716 1150 779 1118 810 C1026 908 823 1029 533 1200 H0 Z`,
  ],
}
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
const page = await browser.newPage()
mkdirSync('public/photos', { recursive: true })
for (const [name, [file, clip]] of Object.entries(sources)) {
  const data = readFileSync('assets/references/' + file)
  const result = await page.evaluate(
    async ({ data, clip, name }) => {
      const image = new Image()
      image.src = data
      await image.decode()
      const canvas = document.createElement('canvas')
      const w = (canvas.width = image.width),
        h = (canvas.height = image.height)
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (clip) ctx.clip(new Path2D(clip))
      ctx.drawImage(image, 0, 0)
      const raw = ctx.getImageData(0, 0, w, h)
      // Only in the blue rubber at the very bottom, exclude the green studio
      // background visible through the gaps between individual tread blocks.
      if (name === 'stitching' || name === 'opposite') {
        const close = name === 'stitching'
        for (let y = close ? 693 : 596; y < h; y++) {
          const start = close ? Math.max(0, Math.floor(1200 - (y - 693) * 1.48)) : 790
          for (let x = start; x < w; x++) {
            const k = (y * w + x) * 4
            const spill = raw.data[k + 1] - Math.max(raw.data[k], raw.data[k + 2])
            raw.data[k + 3] *= Math.max(0, Math.min(1, (13 - spill) / 13))
          }
        }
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
    { name, data: 'data:image/' + file.split('.')[1] + ';base64,' + data.toString('base64'), clip },
  )
  const { width, height, bytes } = result
  console.log(name, width, height)
  writeFileSync('public/photos/' + name + '.webp', Buffer.from(bytes, 'base64'))
}
await browser.close()
