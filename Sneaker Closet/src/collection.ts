export type Sneaker = {
  name: string
  colorway: string
  photo: string
  swatches: string[]
  // The light behind and beneath its platform.
  accent: string
  inspection: { pitch?: number }
  // Shift the contact shadow toward the heel on soles with an upturned toe.
  shadowOffset?: number
}

// Every photograph shows the toe on the right.
export const collection: Sneaker[] = [
  {
    name: 'Jordan Luka 1',
    colorway: 'Racer Blue / Ghost Green / Racer Pink',
    photo: '/photos/luka.webp',
    inspection: {},
    swatches: ['#3046a4', '#b6de79', '#f45163'],
    accent: '#8fe070',
    shadowOffset: -5,
  },
  {
    name: 'Nike Zoom Freak 4 TB',
    colorway: 'Game Royal',
    photo: '/photos/freak-inspect.webp',
    inspection: {},
    swatches: ['#2453b9', '#fff'],
    accent: '#3d84ff',
    shadowOffset: -6,
  },
  {
    name: 'Air Jordan 1 High',
    colorway: 'Bred / Banned',
    photo: '/photos/bred.webp',
    inspection: {},
    swatches: ['#202021', '#c52e32', '#fff'],
    accent: '#ff2f38',
    shadowOffset: -6,
  },
  {
    name: 'Air Jordan 1 High',
    colorway: 'Royal',
    photo: '/photos/royal-inspect.webp',
    inspection: {},
    swatches: ['#1376bf', '#212124', '#fff'],
    accent: '#1f74ff',
    shadowOffset: -7,
  },
  {
    name: 'Air Jordan 1 KO High',
    colorway: 'Black / Field Purple',
    photo: '/photos/ko.webp',
    inspection: {},
    swatches: ['#222224', '#7842bc', '#fff'],
    accent: '#8f4dff',
    shadowOffset: -5,
  },
  {
    name: 'Air Jordan 1 Low',
    colorway: 'Purple Mocha',
    photo: '/photos/mocha-inspect.webp',
    inspection: {},
    swatches: ['#775a43', '#b578cb', '#fff'],
    accent: '#cb95f5',
    shadowOffset: -7,
  },
]
