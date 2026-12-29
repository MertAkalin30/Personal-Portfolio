export type XYZ = [number, number, number]
export const exhibit = {
  name: 'Air Jordan 1 Low',
  model: {
    path: '/assets/featured-sneaker.glb',
    fallback: '/experiments/procedural/assets/reference-study.glb',
    scale: 1,
    position: [0, 0, 0] as XYZ,
    rotation: [0, 0, 0] as XYZ,
    roughnessMultiplier: 1,
    brightness: 1,
  },
  shelf: [0, 0, 0] as XYZ,
  pivotHeight: 0.86,
  displayRotation: [0, 0.28, 0] as XYZ,
  inspectionRotation: [0.24, 0.76, -0.1] as XYZ,
}

type Detail = {
  title: string
  description: string
  point: XYZ
  normal: XYZ
  rotation: XYZ
  zoom: number
}
export const details: Detail[] = [
  {
    title: 'Perforated toe box',
    description:
      'Rows of small perforations follow the curve of the green toe box, framed in blue.',
    point: [-1.15, 0.86, 0.16],
    normal: [0, 1, 0],
    rotation: [1.12, 0.22, -0.02],
    zoom: 1.23,
  },
  {
    title: 'Laces & tongue',
    description: 'Flat blue laces cross over a white tongue, picking up the blue of the collar.',
    point: [-0.12, 1.36, 0.02],
    normal: [0, 1, 0],
    rotation: [1.32, 0.21, 0],
    zoom: 1.24,
  },
  {
    title: 'Side panels & Swoosh',
    description: 'Green stitching traces the dark blue Swoosh as it tapers toward the heel.',
    point: [0.48, 0.62, 0.61],
    normal: [0, 0, 1],
    rotation: [0.05, -0.2, 0.07],
    zoom: 1.26,
  },
  {
    title: 'Cream midsole',
    description: 'A fine dark line follows the cream midsole from the raised toe to the heel.',
    point: [-0.32, 0.17, 0.7],
    normal: [0, 0, 1],
    rotation: [-0.16, 0.25, -0.08],
    zoom: 1.28,
  },
  {
    title: 'Outsole & tread',
    description: 'Circular grooves beneath the forefoot give way to angular blocks at the heel.',
    point: [-0.85, 0.01, 0],
    normal: [0, -1, 0],
    rotation: [-1.53, 0.08, 0.02],
    zoom: 1.17,
  },
]
