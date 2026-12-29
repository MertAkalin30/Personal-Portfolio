import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
const folder=process.argv[2]||'renders'
const width=Number(process.argv[3]||1440)
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try {
 const page=await browser.newPage({viewport:{width,height:Math.round(width*.59)}})
 await page.route('**/product-review',route=>route.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:100vw;height:100vh;display:block"></canvas></body>'}))
 await page.goto('http://localhost:5173/product-review')
 await page.evaluate(async()=>{
   const {createWorld}=await import('/experiments/procedural/src/world.ts')
   const {exhibit}=await import('/experiments/procedural/src/config.ts')
   const w=await createWorld(document.querySelector('canvas'))
   const {camera,scene,renderer,pivot,shelf,values,lights}=w
   shelf.visible=false
   values.power.value=.13
   lights.key.intensity=1.85
   renderer.toneMappingExposure=1.02
   window.angle=([x,y,z,dist,span])=>{
     pivot.rotation.set(x,y,z)
     pivot.position.set(0,1.48,1.61)
     camera.position.set(0,1.48,dist+1.61)
     camera.lookAt(pivot.position)
     camera.fov=2*Math.atan(span/2/camera.aspect/dist)*180/Math.PI
     camera.updateProjectionMatrix()
     renderer.render(scene,camera)
   }
 })
 for(const [name,view] of Object.entries({
  side:[0,0,0,36,4.55],top:[Math.PI/2,0,0,36,4.55],
  'three-quarter':[.22,.85,0,9.5,4.15],heel:[.06,-Math.PI/2,0,16,4.05],outsole:[-Math.PI/2,0,0,36,4.55],
 })){
   await page.evaluate(view=>window.angle(view),view)
   await page.screenshot({path:folder+'/'+name+'.png'})
 }
}finally{await browser.close()}
