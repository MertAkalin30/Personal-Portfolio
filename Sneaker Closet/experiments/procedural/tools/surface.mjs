import { Document, NodeIO } from '@gltf-transform/core'
import { PNG } from 'pngjs'
import { BufferGeometry, Float32BufferAttribute, Vector3, CatmullRomCurve3 } from 'three'
import fs from 'node:fs'

const doc = new Document()
const scene = doc.createScene()
const buffer = doc.createBuffer()
export const mix = (a, b, t) => a + (b - a) * t
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
export const shade = (c, s) => c.map((v) => v * s)

// Piecewise Hermite curves through measurements in the reference plane.
export const spline = (rows) => (x) => {
  let i = 0
  while (i < rows.length - 2 && rows[i + 1][0] < x) i++
  const [a, b, c, d] = [rows[i - 1] || rows[i], rows[i], rows[i + 1], rows[i + 2] || rows[i + 1]]
  const l = c[0] - b[0],
    t = clamp((x - b[0]) / l)
  return (
    mix(b[1], c[1], t * t * (3 - 2 * t)) +
    t *
      (1 - t) *
      l *
      (((1 - t) * (c[1] - a[1])) / (c[0] - a[0]) - (t * (d[1] - b[1])) / (d[0] - b[0]))
  )
}
export function photo(name) {
  const { data, width, height } = PNG.sync.read(
    fs.readFileSync('assets/references/' + name + '.png'),
  )
  return (x, y) => {
    const i = 4 * (clamp(Math.round(x), 0, width - 1) + width * clamp(Math.round(y), 0, height - 1))
    return [data[i], data[i + 1], data[i + 2]]
  }
}
export function material(name, rough, color, w, h) {
  const m = doc
    .createMaterial(name)
    .setRoughnessFactor(rough)
    .setMetallicFactor(0)
    .setDoubleSided(true)
  if (!w) return m.setBaseColorFactor([...color.map((c) => (c / 255) ** 2.2), 1])
  const png = new PNG({ width: w, height: h, colorType: 2 })
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const c = color((i + 0.5) / w, (j + 0.5) / h)
      const k = (j * w + i) * 4
      for (let a = 0; a < 3; a++) png.data[k + a] = clamp(c[a], 0, 255)
      png.data[k + 3] = 255
    }
  const texture = doc
    .createTexture(name)
    .setMimeType('image/png')
    .setImage(PNG.sync.write(png, { colorType: 2 }))
  return m.setBaseColorTexture(texture)
}

const attr = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
export function patch(name, mat, n, m, point, flip = false) {
  const positions = [],
    uv = [],
    indices = []
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = j / m
      const [x, y, z, s = u, t = v] = point(u, v)
      positions.push((x - 510) / 248, (1011 - y) / 248, z / 248)
      uv.push(s, t)
      if (i < n && j < m) {
        const a = j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          d = c + 1
        indices.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
      }
    }
  mesh(name,mat,positions,indices,uv)
}

export function mesh(name,mat,positions,indices,uv,colors) {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const p = doc
    .createPrimitive()
    .setMaterial(mat)
    .setAttribute('POSITION', attr('VEC3', geo.attributes.position.array))
    .setAttribute('NORMAL', attr('VEC3', geo.attributes.normal.array))
    .setAttribute('TEXCOORD_0', attr('VEC2', new Float32Array(uv)))
    .setIndices(attr('SCALAR', geo.index.array))
  if(colors)p.setAttribute('COLOR_0',attr('VEC3',new Float32Array(colors)))
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)))
}
// Batch thread runs per material. Distances here and in the pattern pieces
// are measured in the same units as the side reference.
const batches=new Map()
export function cord(mat, path, radius, spacing=0) {
  const curve=new CatmullRomCurve3(path.map(p=>new Vector3(...p)))
  const length=curve.getLength()
  const count=spacing? Math.max(1,Math.round(length/spacing)):1
  const segments=spacing?3:Math.max(path.length,Math.ceil(length/2))
  const sides=spacing?4:8
  if(!batches.has(mat))batches.set(mat,{pos:[],ids:[],uv:[]})
  const {pos,ids,uv}=batches.get(mat)
  const up=new Vector3(0,1,0)
  for(let j=0;j<count;j++){
    for(let k=0;k<=segments;k++){
      const t=spacing?(j+.06+k/segments*.88)/count:k/segments
      const p=curve.getPointAt(t), tangent=curve.getTangentAt(t)
      const a=new Vector3().crossVectors(tangent,Math.abs(tangent.y)>.97?new Vector3(1,0,0):up).normalize()
      const b=tangent.clone().cross(a)
      const r=radius*(spacing && (k===0||k===segments)?.48:1)
      const base=pos.length/3
      for(let i=0;i<sides;i++){
        const angle=2*Math.PI*i/sides
        const q=p.clone().addScaledVector(a,r*Math.cos(angle)).addScaledVector(b,r*Math.sin(angle))
        pos.push((q.x-510)/248,(1011-q.y)/248,q.z/248)
        uv.push(t,i/sides)
        const f=base+i, g=base+(i+1)%sides
        if(k)ids.push(f-sides,g-sides,f, f,g-sides,g)
      }
    }
  }
}
export async function write() {
  for(const [mat,{pos,ids,uv}] of batches)mesh(mat.getName(),mat,pos,ids,uv)
  fs.mkdirSync('experiments/procedural/assets', { recursive: true })
  await new NodeIO().write('experiments/procedural/assets/reference-study.glb', doc)
}
