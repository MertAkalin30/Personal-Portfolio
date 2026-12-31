export type Website = {
  // Its own, among these.
  id: string
  name: string
  // One or two sentences.
  description: string
  // A word or two, such as 'Fashion' or 'Automotive'.
  category: string
  // A picture of the site, 16:10, from public/. Without one, the card shows the name.
  thumbnail?: string
  // The deployed site, which opens in a new tab. Leave it out until there is
  // one: the project is still listed, without a link.
  liveUrl?: string
  // Stands in for a missing liveUrl under npm run dev only, never in a build.
  localUrl?: string
  status: 'live' | 'in-development' | 'coming-soon'
}

// Creative Websites on the monitor, in this order. To add one, copy an entry and
// give it its own id. The gallery needs no changes.
export const websites: Website[] = [
  {
    id: 'off-season',
    name: 'OFF SEASON',
    description:
      'A fan-concept storefront for two team puffer jackets, with scroll-driven campaigns and a shop where each jacket turns in 3D.',
    category: 'Fashion',
    thumbnail: '/projects/off-season.webp',
    liveUrl: 'https://off-season-alpha.vercel.app/home/',
    status: 'live',
  },
  {
    id: 'huracan-evo',
    name: 'Huracán EVO: The Art of Motion',
    description:
      'An independent concept: a cinematic scroll drive in 3D, from a dark studio to an alpine road, with a configurator for paint, wheels and calipers.',
    category: 'Automotive',
    thumbnail: '/projects/huracan-evo.webp',
    liveUrl: 'https://lamborghini-beta-steel.vercel.app/',
    status: 'live',
  },
]

export const statusLabels: Record<Website['status'], string> = {
  live: 'Live',
  'in-development': 'In development',
  'coming-soon': 'Coming soon',
}

// The part of the address after #projects/ that belongs to the gallery, so no
// project in projects.ts can have this id.
export const gallery = 'websites'
export function atWebsites() {
  const [page, section] = location.hash.slice(1).split('/')
  return page === 'projects' && section === gallery
}
