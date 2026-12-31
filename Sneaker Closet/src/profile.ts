import { currentCredential } from './credentials'
import { currentProject } from './projects'
import { atWebsites } from './websites'

export const titles = {
  about: 'About',
  'my-story': 'My Story',
  projects: 'Projects',
  resume: 'Résumé',
  contact: 'Contact',
  nature: 'Nature & Travel',
  sports: 'Sports',
}
export type Page = keyof typeof titles
export const navigation: Page[] = ['about', 'projects', 'resume', 'contact']

export type Jersey = {
  id: string
  name: string
  number: number
  team: string
  // Tells apart two jerseys of the same player, such as 'Blue' and 'The Town'.
  edition?: string
  // The light and dark accent beside this jersey, usually the team's colors.
  accents: [string, string]
  // The glow around its frame in the gallery.
  light: string
  // Hangs in the room as well. The others appear only in the gallery.
  onWall?: boolean
  // Its place on public/studio/jerseys.webp, counted from 0. A jersey with a
  // picture of its own uses photo instead: a transparent 3:4 cutout in public/.
  sheet?: number
  photo?: string
  // One sentence under the player's name in the gallery.
  note: string
}
// Both Curry jerseys share this.
const aboutCurry = 'My favorite player ever and the reason I started watching basketball.'
const collection: Jersey[] = [
  {
    id: 'zion',
    name: 'Zion Williamson',
    number: 1,
    team: 'New Orleans Pelicans',
    accents: ['#d6b26a', '#b81a30'],
    light: '#6f8dff',
    photo: '/studio/jersey-zion.webp',
    note: 'Been a fan since watching his crazy dunks at Duke.',
  },
  {
    id: 'lebron',
    name: 'LeBron James',
    number: 23,
    team: 'Los Angeles Lakers',
    accents: ['#fdb927', '#7a4fc0'],
    light: '#9c6cff',
    photo: '/studio/jersey-lebron.webp',
    note: "It's LeBron, the GOAT.",
  },
  {
    id: 'curry-blue',
    name: 'Stephen Curry',
    number: 30,
    team: 'Golden State Warriors',
    edition: 'Blue',
    accents: ['#ffc72c', '#1d428a'],
    light: '#3f7dff',
    photo: '/studio/jersey-curry-blue.webp',
    note: aboutCurry,
  },
  {
    id: 'derozan',
    name: 'DeMar DeRozan',
    number: 10,
    team: 'Toronto Raptors',
    accents: ['#ff5a6b', '#b4b7bd'],
    light: '#ff3f4e',
    photo: '/studio/jersey-derozan.webp',
    note: 'Loved watching him in Toronto in 2018 before he got traded.',
  },
  {
    id: 'poole',
    name: 'Jordan Poole',
    number: 3,
    team: 'Golden State Warriors',
    accents: ['#ffc72c', '#1d428a'],
    light: '#ffbe3d',
    sheet: 0,
    onWall: true,
    note: 'One of my favorite Warriors before he got traded.',
  },
  {
    id: 'wiggins',
    name: 'Andrew Wiggins',
    number: 22,
    team: 'Golden State Warriors',
    accents: ['#ffc72c', '#1d428a'],
    light: '#7fa2ff',
    sheet: 1,
    onWall: true,
    note: 'His 2022 playoff run was so essential to the Warriors winning the championship.',
  },
  {
    id: 'curry',
    name: 'Stephen Curry',
    number: 30,
    team: 'Golden State Warriors',
    edition: 'The Town',
    accents: ['#ffc72c', '#1d428a'],
    light: '#ffc98a',
    photo: '/studio/jersey-curry-town.webp',
    onWall: true,
    note: aboutCurry,
  },
]

export const wall = collection.filter((jersey) => jersey.onWall)
// In the order of the gallery, which ends at the frames that hang in the room.
export const jerseys = [...collection.filter((jersey) => !jersey.onWall), ...wall]
export const jerseyLabel = ({ name, number, edition }: Jersey) =>
  `${name} ${number}` + (edition ? ', ' + edition : '')

// A frame opens its jersey within About.
export function currentJersey() {
  return jerseys.find(({ id }) => location.hash === '#about/' + id)
}

export function currentPage(): Page | null {
  const section =
    currentJersey() || currentProject() || atWebsites() || currentCredential()
      ? location.hash.slice(1).split('/')[0]
      : location.hash.slice(1)
  return Object.hasOwn(titles, section) ? (section as Page) : null
}

export const profile = {
  // Said when the visitor walks up to the basket of balls.
  sports:
    'I love playing basketball, am learning and improving at soccer, and have a great time playing fantasy football!',
  name: 'Mert',
  fullName: 'Mert Akalin',
  place: 'UCLA · Los Angeles',
  // The message above the phone when a visitor first enters the room.
  welcome:
    'Welcome to my space! I’m Mert, a Business Economics student at UCLA. Feel free to look around.',
  // The panel beside the projects on the monitor.
  studies: 'UCLA · Business Economics',
  // The first line is set large, the rest as text.
  lede: "I'm a Business Economics student at UCLA with a strong interest in finance and entrepreneurship.",
  about: "I'm curious about how businesses grow and how AI can be used to solve real problems.",
  // The pictures are CC0 photographs, from Flickr and StockSnap.
  // Below the text above. Edit, add or remove entries as the focus changes.
  learning: [
    {
      picture: '/projects/skill-finance.webp',
      short: 'Finance',
      topic: 'Financial Analysis',
      text: 'Strengthening my understanding of accounting, valuation, and financial modeling.',
    },
    {
      picture: '/projects/skill-ai.webp',
      short: 'AI',
      topic: 'AI & Automation',
      text: 'Building tools with AI and experimenting with ways to improve business workflows.',
    },
    {
      picture: '/projects/skill-web.webp',
      short: 'Web',
      topic: 'Web Design',
      text: 'Designing and building interactive websites with motion and 3D.',
    },
  ],
  story: 'My personal story is coming soon.',
  contact: 'Always happy to connect. Feel free to reach out.',
  email: 'mertakalin30@ucla.edu',
  linkedin: 'https://www.linkedin.com/in/mertakalin',
}
