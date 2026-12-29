import Delaunator from 'delaunator'
import {material,mesh,smooth,cord} from './surface.mjs'

// Toe-box punches traced in the 2000 px overhead photograph.
const holes=[
 [455,1424],[494,1437],[532,1446],[571,1453],[617,1458],[658,1460],[701,1459],[739,1456],[774,1448],[808,1440],[842,1430],
 [495,1498],[537,1504],[579,1505],[623,1508],[660,1508],[699,1508],[739,1505],[777,1503],[812,1497],
 [545,1533],[606,1538],[663,1525],[720,1538],[773,1532],
 [520,1553],[584,1563],[746,1561],[805,1554],
 [566,1591],[665,1584],[768,1587],[539,1616],[784,1612],
 [598,1653],[665,1649],[733,1650],[579,1689],[623,1688],[665,1686],[709,1687],[750,1689],
].map(([a,b])=>[(1803-b)*.537+77,(a-655)*.532])

export function vamp({lip,center,toeSpan,toeDrop}) {
  const points=[],tags=[],vertices=[],colors=[],uv=[],indices=[]
  const paint=material('Green vamp',.58,[0,141,87])
  function surface(x,z){
    const t=Math.min(1,Math.abs(z)/Math.max(1,toeSpan(x)))
    return lip(x)+toeDrop(x)*t**2.6+1.2*Math.sin(x*.096+z*.013)*smooth(257,335,x)
  }
  function push(x,z,d=0,c=1,id=-1) {
    const y=surface(x,z)+d
    const i=tags.length
    tags.push(id)
    points.push([x,z])
    uv.push((x-76)/325,(z+165)/330)
    vertices.push((x-510)/248,(1011-y)/248,(center(x)+z)/248)
    const ao=c*(1-.25*smooth(.88,1,Math.abs(z)/Math.max(1,toeSpan(x))))*(1-.38*smooth(308,357,x))
    colors.push(ao,ao,ao)
    return i
  }
  const safe=(x,z)=>holes.every(([a,b])=>(x-a)**2+(z-b)**2>31)
  // The green leather goes under the rounded lip of the blue mudguard.
  for(let x=76;x<=371;x+=2){
    const r=toeSpan(x)
    if(x%4===0)for(let z=-Math.floor((r-1)/4)*4;z<r-1;z+=4)if(safe(x,z))push(x,z)
    push(x,r+1,1)
    push(x,-r-1,1)
  }
  const n=14
  function circle(x,z,r,d,c,id){
    return Array.from({length:n},(_,i)=>push(x+r*Math.cos(i*Math.PI*2/n),z+r*Math.sin(i*Math.PI*2/n),d,c,id))
  }
  const rims=holes.map(([x,z],id)=>circle(x,z,3.92,0,.96,id))
  const tri=Delaunator.from(points).triangles
  for(let i=0;i<tri.length;i+=3){
    const [a,b,c]=tri.subarray(i,i+3)
    if(tags[a]>=0 && tags[a]===tags[b] && tags[a]===tags[c])continue
    if(Math.max(points[a][0],points[b][0],points[c][0])-Math.min(points[a][0],points[b][0],points[c][0])>11)continue
    indices.push(a,b,c)
  }
  // Beveled mouth, visible cut wall and a dark backing below each opening.
  holes.forEach(([x,z],id)=>{
    let rim=rims[id]
    for(const [r,depth,c] of [[3.04,.36,1.07],[2.72,1,.42],[2.64,5,.07],[.08,5.3,.06]]){
      const inner=circle(x,z,r,depth,c,id)
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        indices.push(rim[i],inner[i],inner[j],rim[i],inner[j],rim[j])
      }
      rim=inner
    }
  })
  mesh('Perforated vamp',paint,vertices,indices,uv,colors)
}

export function swoosh(surface, sign) {
  // Paired cubic boundaries follow the outer edge and the hook of the profile.
  const outside=[
    [[618,761],[576,786],[534,829],[559,865]],
    [[559,865],[581,898],[649,886],[737,858]],
    [[737,858],[822,832],[920,782],[984,757]]
  ]
  const inside=[
    [[618,761],[614,788],[606,811],[623,827]],
    [[623,827],[641,845],[688,829],[726,818]],
    [[726,818],[818,798],[921,752],[984,735]]
  ]
  const curve=(paths,t)=>{
    const i=Math.min(2,Math.floor(3*t)), f=t*3-i
    const [a,b,c,d]=paths[i]
    return a.map((x,k)=>x*(1-f)**3+3*b[k]*f*(1-f)**2+3*c[k]*f*f*(1-f)+d[k]*f**3)
  }
  const location=(u,v,height)=>{
    const a=curve(outside,u),b=curve(inside,u)
    const x=a[0]+(b[0]-a[0])*v,y=a[1]+(b[1]-a[1])*v
    return surface(x,y,height,sign)
  }
  return {curve,inside,outside,location}
}
