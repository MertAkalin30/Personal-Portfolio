// Everything in the travel journal. To add a destination, copy an entry and give
// it its own id. Each one gets a line in the index and fills a page, in this
// order. Every two pages make a spread, so a fifth brings another page to turn.
export type Entry = {
  id: string
  place: string
  // A short line under the name, such as a country or a region.
  detail?: string
  // The engraving on its page and the one in the index, from public/. Leave out
  // for none. tools/engravings.mjs draws new ones.
  plate?: string
  vignette?: string
  // Northern lights above the engraving.
  aurora?: boolean
  // Words around a small ink stamp, and its color. Leave out for none.
  stamp?: { words: string; ink: string }
}

export const journal: {
  owner: string
  title: string
  // The engravings facing the title page, from top to bottom.
  frontispiece: string[]
  entries: Entry[]
} = {
  owner: 'Mert Akalin',
  title: 'Dream Destinations',
  frontispiece: ['/atlas/alps-wide.webp', '/atlas/fjord-wide.webp'],
  entries: [
    {
      id: 'swiss-alps',
      place: 'Swiss Alps',
      detail: 'Switzerland',
      plate: '/atlas/alps.webp',
      vignette: '/atlas/alps-wide.webp',
      stamp: { words: 'Dream destination', ink: '#2f5d49' },
    },
    {
      id: 'norway',
      place: 'Norway',
      detail: 'Fjords and northern lights',
      plate: '/atlas/fjord.webp',
      vignette: '/atlas/fjord-wide.webp',
      aurora: true,
      stamp: { words: 'Dream destination', ink: '#2f5d49' },
    },
    {
      id: 'patagonia',
      place: 'Patagonia',
      detail: 'Glaciers and turquoise lakes',
      plate: '/atlas/patagonia.webp',
      vignette: '/atlas/patagonia-wide.webp',
      stamp: { words: 'Dream destination', ink: '#2f5d49' },
    },
    {
      id: 'lake-tahoe',
      place: 'Lake Tahoe',
      detail: 'Sierra Nevada',
      plate: '/atlas/tahoe.webp',
      vignette: '/atlas/tahoe-wide.webp',
      stamp: { words: 'Dream destination', ink: '#2f5d49' },
    },
  ],
}
