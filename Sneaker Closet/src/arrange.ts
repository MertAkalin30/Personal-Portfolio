import { collection } from './collection'

// slots[i] is the shelf position of collection[i]. The collection itself never
// changes order, so the carousel, counters and direct selection are unaffected.
export type Slots = number[]
const original: Slots = collection.map((_, i) => i)

function hue(color: string) {
  const hex = color.length === 4 ? color.replace(/[^#]/g, '$&$&') : color
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const range = max - Math.min(r, g, b)
  if (!range) return { hue: 0, range }
  const turn =
    max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4
  return { hue: turn * 60, range }
}
// Sort by the most vivid swatch, starting the wheel at red.
const vivid = collection.map(({ swatches }) => {
  const best = swatches.map(hue).reduce((a, b) => (b.range > a.range ? b : a))
  return (best.hue + 20) % 360
})

function ranked(compare: (a: number, b: number) => number): Slots {
  const slots: Slots = []
  const order = [...original].sort((a, b) => compare(a, b) || a - b)
  order.forEach((shoe, slot) => (slots[shoe] = slot))
  return slots
}
export const arrangements = [
  { name: 'Original', slots: original },
  { name: 'Color', slots: ranked((a, b) => vivid[a] - vivid[b]) },
  {
    name: 'Name',
    slots: ranked((a, b) => collection[a].name.localeCompare(collection[b].name)),
  },
]
export const arrangementOf = (slots: Slots) =>
  arrangements.findIndex((item) => item.slots.every((slot, i) => slot === slots[i]))

const storageKey = 'closet-arrangement'
export function savedSlots(): Slots {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (
      Array.isArray(saved) &&
      saved.length === original.length &&
      original.every((slot) => saved.includes(slot))
    )
      return saved
  } catch {}
  return original
}
export function saveSlots(slots: Slots) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(slots))
  } catch {}
}
