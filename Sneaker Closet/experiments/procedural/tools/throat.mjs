import {patch,material,smooth,clamp,mix,shade,blend,cord} from './surface.mjs'
const {sin,cos,abs,PI}=Math

export function throat({lip,center,endZ,surface,top,seam,whiteStitch}){
 const canvas=material('Cotton binding',.86,[212,210,202])
 const tongueMat=material('Tongue canvas',.86,(u,v)=>{
   const x=663+(2*v-1)*184
   const y=1380-u*857
   const color=top(x,clamp(y,581,790))
   const logo=y<790&&y>645&&abs(x-663)<92&&color[2]>color[0]*1.16
   const shadeEdge=1-.17*Math.abs(v*2-1)**4-.18*smooth(.86,.56,u)
   const fabric=[219,217,209]
   return shade(logo?color:fabric,shadeEdge*(1+.017*sin(v*400*PI)*sin(u*800*PI)))
 },850,440)
 const tongue=(u,v)=>{
   const t=v*2-1
   const round=1-Math.sqrt(1-t**8)
   const flare=smooth(.65,1,u)
   const x=330+403*u+flare*(41*t*t-13*round)
   const y=lip(Math.min(670,x))+6-69*u**6+flare*(68*t*t+15*round)
      -10*(1-t*t)+9*smooth(.11,0,u)+1.6*cos(u*PI*14)*(1-flare)
   const z=center(x)+t*(endZ(x)*.91+1-5*flare)
   return [x,y,z]
 }
 patch('Tongue face',tongueMat,112,56,tongue,true)
 patch('Tongue back',canvas,72,48,(u,v)=>{
    const [x,y,z]=tongue(u,v)
    return [x+12*u,y+14,z]
 })
 patch('Tongue binding',canvas,64,14,(v,t)=>{
    const [x,y,z]=tongue(1,v)
    return [x+6-6*cos(PI*t)+7*sin(PI*t),y+7-7*cos(PI*t)-6*sin(PI*t),z]
 })
 for(const s of [0,1]){
   patch('Folded tongue edge',canvas,84,8,(u,v)=>{
     const [x,y,z]=tongue(u,s)
     return [x+12*u*v,y+14*v,z+(2*s-1)*6*sin(PI*v)]
   })
 }
 cord(whiteStitch,Array.from({length:65},(_,i)=>{
   const [x,y,z]=tongue(.984,i/64)
   return [x-.7,y-.65,z]
 }),1.15,5.2)
 const holes=[352,399,446,495,546,603,655]
 const eye=material('Recessed eyelet',.78,[18,23,42])
 const lace=material('Woven laces',.89,(u,v)=>{
    const s=2*PI*(v*24), t=2*PI*u*85
    const weave=cos(t+.86*sin(s))+sin(s-t*.5)*.65
    return shade([27,46,110],(.96+.105*weave)*(.77+.23*sin(u*PI)**.4))
 },512,176)
 for(const sign of [1,-1]){
    for(const x of holes){
      patch('Punched eyelet',eye,22,5,(u,v)=>{
        const angle=u*PI*2, r=7.7*v
        const q=x+cos(angle)*r
        return surface(q,lip(x)+22+sin(angle)*r,1.2,sign)
      })
    }
    cord(seam,Array.from({length:53},(_,i)=>{
      const x=340+125*i/52
      return surface(x,lip(x)+44+3*sin(i*.082),1,sign)
    }),.86,5.6)
 }
 // A rounded flat ribbon travels through a pair of eyelets and drops
 // against the tongue between the two over-under crossings.
 function strap(x1,x2,layer,row){
    const pow=(x,n)=>Math.sign(x)*Math.abs(x)**n
    patch('Woven ribbon',lace,60,16,(u,v)=>{
      const t=u*2-1,a=v*2*PI,at=abs(t),turn=smooth(.69,.985,at)
      const twist=(.09+.055*cos(row*5))*sin(PI*t+row*2.3)
      const width=10.8*pow(cos(a),.64)*(1-.39*turn)
      const thick=2.43*pow(sin(a),.7)+width*twist
      const x=mix(x1,x2,u)+width+sin(u*PI)*sin((row+layer)*2.7)*2.1
      const pick=surface(x,lip(x)+22,0,t>0?1:-1)
      const rim=abs(pick[2]-center(x))
      const z=at*(rim+14+layer*2)+thick*turn-19*smooth(.934,1,at)
      const bulge=layer*6.1*(1-.27*cos(PI*t*2))+(row===0?3:0)
      const height=10+bulge+2*sin(t*3+row*.8)+smooth(596,661,x)*9
      const y=lip(x)-height*(1-.36*at*at)+turn*(21+height*.64)+thick*(1-turn)
      return [x,y,center(x)+Math.sign(t)*z]
    })
 }
 strap(352,352,0,0)
 for(let i=0;i<holes.length-1;i++){
    strap(holes[i],holes[i+1],0,i+1)
    strap(holes[i+1],holes[i],1,i+1)
 }
 patch('Lace keeper',canvas,22,16,(u,v)=>{
   const x=471+48*u, t=v*2-1
   return [x,lip(x)-22+23*abs(2*u-1)**5+1.5*t*t,center(x)+23*t]
 },true)
}
