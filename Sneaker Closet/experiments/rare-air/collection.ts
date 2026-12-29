import { views, type Photograph } from './photographs'

export type Sneaker = {
  id: string
  name: string
  colorway: string
  code?: string
  swatches?: string[]
  images: [Photograph, ...Photograph[]]
  // Optional extra shelf photographs when this is the only shoe.
  shelfViews?: string[]
}

export const collection: [Sneaker, ...Sneaker[]] = [
  {
    id: 'rare-air',
    name: 'Air Jordan 1 Low',
    colorway: 'Rare Air',
    code: '553558-147',
    swatches: ['#334fb2', '#00a66e', '#f1e3bf'],
    images: views,
    shelfViews: ['pair', 'heel'],
  },
]

export function displaysFor(shoes: Sneaker[]) {
  return shoes.flatMap((shoe, index) => {
    const [cover, ...rest] = shoe.images
    const extras =
      shoes.length === 1 ? rest.filter((photo) => shoe.shelfViews?.includes(photo.file)) : []
    return [cover, ...extras].map((photo) => ({ shoe, index, photo }))
  })
}

export type Display = ReturnType<typeof displaysFor>[number]

// The shelf and the inspection animation share a contact point and size.
export function shelfWidth(photo: Photograph, w: number, h: number) {
  const portrait = w <= h
  const fraction = portrait ? (w <= 700 ? 0.74 : 0.63) : 0.49
  return Math.min(
    w * fraction,
    h * 0.87,
    (h * (portrait ? 0.31 : 0.38) * photo.width) / photo.height,
  )
}
