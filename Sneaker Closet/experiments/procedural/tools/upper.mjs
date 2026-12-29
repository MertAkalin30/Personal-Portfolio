import {patch,material,mix,smooth,spline,clamp,blend,shade,cord} from './surface.mjs'
import {vamp,swoosh} from './vamp.mjs'
import {throat} from './throat.mjs'

export function buildUpper({side,top,center,breadth,upperEdge,width,arc}){
 const lip=spline([
  [35,881],[42,857],[56,835],[76,822],[150,810],[245,795],[315,776],[360,763],[407,748],[470,718],[536,688],[594,665],[640,650],[681,637],[717,649],[756,677],[810,704],[856,708],[907,699],[956,689],[998,686]
 ])
 const toeSpan=spline([[76,0],[97,68],[135,93],[203,119],[263,134],[306,143],[330,132],[349,95],[371,90]])
 const edgeSpline=spline([[35,0],[76,0],[305,142],[321,134],[334,110],[351,76],[409,84],[480,81],[566,85],[654,101],[716,111],[793,116],[844,118],[909,107],[967,68],[998,0]])
 const toeBoundary=spline([[35,881],[50,842],[76,822],[117,834],[205,841],[258,846],[279,852],[311,874],[321,874],[337,850],[346,789],[351,767],[360,763]])
 const toeDrop=x=>Math.max(0,toeBoundary(x)-lip(x))*smooth(76,104,x)*smooth(345,315,x)
 const endZ=x=>x<76?0:x<306?toeSpan(x):x>844?118*arc((998-x)/154):edgeSpline(x)
 const topY=x=>mix(lip(x)+toeDrop(x),lip(x),smooth(308,341,x))
 const shape=(x,v)=>{
    const t=1-(1-v)**mix(2.25,1.35,smooth(300,370,x))
    const r=width(x,35,998)*.936
    const end=Math.min(r,endZ(x))
    const y=mix(upperEdge(x)+1,topY(x),t)
    const power=mix(2.45,1.46,smooth(270,370,x))
    const throat=smooth(305,375,x)*smooth(765,645,x)
    const z=end+(r-end)*Math.max(0,1-t**power)**(1/power)
       +r*(.028*Math.sin(Math.PI*t)-.037*Math.sin(2*Math.PI*t)*smooth(350,520,x)) - throat*9*Math.sin(Math.PI*t)
    return [x-35*t*smooth(842,998,x),y,z]
 }
 const vf=(x,y)=>1-clamp((y-topY(x))/(upperEdge(x)+1-topY(x)))**(1/mix(2.25,1.35,smooth(300,370,x)))
 const heelEdge=spline([[766,940],[781,881],[808,844],[849,816],[962,772],[998,769]])
 const collarLine=spline([[470,783],[504,775],[546,744],[582,719],[645,708],[680,697],[720,663],[733,652]])
 const faceLine=y=>471+31*((y-796)/144)**2-4*Math.sin((y-715)*.023)
 // Thin raised edges model the panel breaks. Units are profile pixels.
 const relief=(x,y)=>{
   const heel=smooth(770,786,x)*smooth(-1.2,3,y-heelEdge(x))
   const lace=smooth(-2,2,faceLine(y)-x)*smooth(322,359,x)
   const rim=smooth(2,-2,y-collarLine(x))*smooth(476,504,x)*smooth(741,719,x)
   return 3.5*heel+3.1*lace+3.4*rim
 }
 function point(x,v,sign,height=0){
   const [X,y,z]=shape(x,v)
   const toward=smooth(873,998,x)
   const r=height+relief(x,y)
   return [X+r*toward,y,center(x)+sign*(z+r*Math.sqrt(1-toward**2))]
 }
 const surface=(x,y,height,sign)=>point(x,vf(x,y),sign,height)
 const upperColor=(u,v)=>{
   const x=35+963*u
   const [,y]=shape(x,v)
   let c=side(x,clamp(y,lip(x)+5,upperEdge(x)-3))
   if(x<345){
     // Smooth blue overlay wraps across the toe instead of stretching the side image.
     const blue=shade([27,44,101],.81+.23*v+.045*Math.sin(x*.03))
     c=blend(blue,c,smooth(324,347,x))
   }
   if(x>320 && x<677){
     const base=x<faceLine(y)?[34,51,105]:[197,189,185]
     const depth=y-lip(x)
     const amount=smooth(62,40,depth)*smooth(672,659,x)
     c=blend(c,shade(base,.94+.06*Math.sin(x*.048)+.08*smooth(10,14,depth)),amount)
   }
   if(x>536&&x<960&&y>730&&y<899 && c[2]>c[0]*1.16 && c[1]<c[2]*1.16){
      c=y>heelEdge(x)?[2,131,84]:[200,199,193]
   }
   if(x>=854){
      const line=heelEdge(x)
      let base=blend([160,152,155],[212,208,203],smooth(line-52,line-44,y))
      base=blend(base,[2,132,83],smooth(line-3,line,y))
      c=blend(c,base,smooth(852,938,x))
   }
   return shade(c,(.8+.2*smooth(0,.09,v))*(1-.12*smooth(28,2,y-lip(x))))
 }
 const leather=material('Paneled upper',.59,upperColor,1536,576)
 const blue=material('Folded leather',.58,[25,41,92])
 const seam=material('Blue lockstitch',.81,[38,56,110])
 const whiteStitch=material('Quarter seam',.85,[188,184,175])
 const dark=material('Edge dye',.76,[10,20,43])
 const logo=material('Swoosh leather',.57,[24,35,75])
 const green=material('Green stitching',.79,[6,147,102])
 const knit=material('Padded knit',.93,[26,48,108])
 const lining=material('Interior lining',.97,(u,v)=>shade([24,39,89],1-.73*smooth(0,.8,v)),128,80)
 const interior=material('Footbed',.94,(u,v)=>{
    const c=top(690+(v-.5)*440,206+(1-u)*588)
    return c[0]>c[2]*1.45?shade(c,.7):[15,22,52]
 },384,220)
 vamp({lip,center,toeSpan,toeDrop})
 const sample=(a,b,n,fn)=>Array.from({length:n+1},(_,i)=>fn(mix(a,b,i/n)))
 for(const sign of [1,-1]){
   const grid=(u,v)=>{
     const x=35+963*Math.sin(u*Math.PI*.5)
     return [...point(x,v,sign),(x-35)/963,v]
   }
   patch('Quarter panels',leather,360,68,grid,sign<0)
   // Rolled mudguard with two rows of thread, continuous around the nose.
   patch('Toe overlay edge',blue,145,8,(u,v)=>{
     const x=76+244*u
     const [X,y,z]=point(x,1,sign)
     return [X,y+3-4*Math.sin(v*Math.PI),z+sign*(3*Math.cos(v*Math.PI)-1)]
   })
   for(const [t,radius,pitch] of [[.999,.96,0],[.962,.82,5.5],[.92,.76,5.8]]){
     const path=sample(76,320,104,x=>{
       const [X,y,z]=point(x,t,sign)
       return [X,y-.65,z+sign*.28]
     })
     cord(t===.999?dark:seam,path,radius,pitch)
   }
   for(const offset of [0,-5,-10]){
     cord(offset?seam:dark,sample(724,930,54,y=>surface(faceLine(y)+offset,y,1.15,sign)),offset?.78:1,offset?5.4:0)
   }
   cord(whiteStitch,sample(487,714,54,x=>surface(x,collarLine(x)-7,1.1,sign)),.82,6)
   for(const offset of [4,10])cord(green,sample(787,994,66,x=>surface(x,heelEdge(x)+offset,1,sign)),.8,5.2)
   const {location,curve,inside,outside}=swoosh(surface,sign)
   patch('Applied Swoosh',logo,168,20,(u,v)=>{
     const t=.5-.5*Math.cos(v*Math.PI)
     const h=1.1+3.6*smooth(0,.12,Math.min(t,1-t))*smooth(0,.06,u)
     return location(u,t,h)
   })
   for(const f of [0,1]){
     cord(dark,sample(.001,1,165,u=>location(u,f,1.2)),1.1)
     cord(green,sample(.047,.999,155,u=>{
       const outer=curve(outside,u), inner=curve(inside,u)
       const t=Math.min(.48,5/Math.hypot(outer[0]-inner[0],outer[1]-inner[1]))
       return location(u,f?1-t:t,4.85)
     }),.88,6.6)
   }
   // Roll the padding over a single rounded heel rather than pinching two rims.
   const collar=(u,t)=>{
      const x=344+654*Math.sin(u*Math.PI/2)
      const s=smooth(648,759,x)
      const a=t*Math.PI
      const radius=7+8*s
      const inset=radius*(1-Math.cos(a))
      const q=smooth(847,998,x)
      return [x-35*q-inset*q,lip(x)+5-radius*Math.sin(a),
        center(x)+sign*(endZ(x)+(1-inset)*Math.sqrt(1-q*q))]
   }
   patch('Collar binding',knit,142,16,collar,sign>0)
   patch('Collar lining',lining,142,14,(u,v)=>{
     const [x,y,z]=collar(u,1)
     return [x+8*v,mix(y,upperEdge(x)+4,v),z+sign*5*v]
   },sign>0)
 }
 patch('Footbed',interior,84,20,(u,v)=>{
     const x=318+664*u
     return [x,upperEdge(x)-9,center(x)+(2*v-1)*width(x,35,998)*.9,(x-641)/328,v]
 },true)
 throat({lip,center,endZ,surface,top,blue,seam,whiteStitch})
}
