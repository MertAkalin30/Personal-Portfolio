export const details = {
  toe: [
    'Green toe box',
    'The perforations follow the curve of the green toe box, framed by a blue overlay.',
  ],
  laces: [
    'Blue laces',
    'Flat blue laces cross the white tongue and pass through a central keeper.',
  ],
  swoosh: ['Swoosh', 'Green stitching traces the blue Swoosh and continues toward the heel.'],
  midsole: [
    'Cream midsole',
    'A thin dark line follows the cream midsole as it curves up at the toe.',
  ],
  heel: ['Heel embroidery', 'The blue Wings emblem is embroidered across the green heel panel.'],
  tread: [
    'Outsole tread',
    'Circular grooves under the forefoot meet a pattern of angular blocks at the heel.',
  ],
} as const

export type Feature = keyof typeof details
export type Photograph = {
  file: string
  title: string
  alt: string
  width: number
  height: number
  // Percentage coordinates in the tightly cropped photograph
  pins: [Feature, number, number][]
}
export const views: [Photograph, ...Photograph[]] = [
  {
    file: 'side',
    title: 'Side',
    alt: 'Air Jordan 1 Low Rare Air, side profile',
    width: 1629,
    height: 708,
    pins: [
      ['swoosh', 40, 61],
      ['laces', 45, 22],
      ['toe', 78, 55],
      ['midsole', 60, 90],
    ],
  },
  {
    file: 'opposite',
    title: 'Opposite',
    alt: 'Opposite profile with a seam crossing the Swoosh',
    width: 1086,
    height: 476,
    pins: [
      ['swoosh', 42, 65],
      ['laces', 42, 25],
      ['toe', 79, 59],
      ['midsole', 54, 92],
    ],
  },
  {
    file: 'pair',
    title: 'Pair',
    alt: 'Both shoes from a front three-quarter angle',
    width: 1500,
    height: 610,
    pins: [
      ['toe', 49, 59],
      ['laces', 61, 32],
      ['swoosh', 81, 54],
      ['midsole', 69, 89],
    ],
  },
  {
    file: 'top',
    title: 'Top',
    alt: 'Blue laces, white tongues and perforations seen from above',
    width: 1129,
    height: 1503,
    pins: [
      ['laces', 73, 54],
      ['toe', 24, 81],
    ],
  },
  {
    file: 'heel',
    title: 'Heel',
    alt: 'Embroidered Wings on both green heel panels',
    width: 1503,
    height: 927,
    pins: [
      ['heel', 25, 60],
      ['midsole', 74, 87],
    ],
  },
  {
    file: 'sole',
    title: 'Sole',
    alt: 'Blue outsole with circular traction grooves and heel blocks',
    width: 1501,
    height: 541,
    pins: [['tread', 30, 63]],
  },
  {
    file: 'detail',
    title: 'Detail',
    alt: 'Close-up of blue laces and the stitched Swoosh',
    width: 1190,
    height: 1200,
    pins: [
      ['laces', 36, 39],
      ['swoosh', 71, 61],
      ['toe', 21, 89],
    ],
  },
  {
    file: 'stitching',
    title: 'Stitching',
    alt: 'Heel stitching, cream midsole and blue tread in close-up',
    width: 1174,
    height: 1200,
    pins: [
      ['heel', 74, 22],
      ['midsole', 45, 58],
      ['tread', 65, 72],
    ],
  },
]
export const photoURL = ({ file }: Photograph) => '/photos/' + file + '.webp'
