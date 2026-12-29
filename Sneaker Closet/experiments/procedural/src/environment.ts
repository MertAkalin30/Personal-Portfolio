import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// A distant wall in screen space. The beam and the cove are aligned to the case.
export function environment(scene: T.Scene) {
  const values = {
    reveal: { value: 1 },
    power: { value: 1 },
    ratio: { value: 1 },
    span: { value: 0.8 },
  }
  const wall = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: values,
      depthWrite: false,
      vertexShader: `varying vec2 st;
      void main(){ st=uv; gl_Position=vec4(position.xy,1.,1.); }`,
      fragmentShader: `varying vec2 st;
      uniform float reveal, power, ratio, span;
      float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){
        float y=1.-st.y, x=abs(st.x-.5), u=x/span;
        float grain=noise(gl_FragCoord.xy)-.5;
        float room=.022+.022*(1.-y);
        float cone=exp(-pow(u/(.22+y*.52),2.6));
        float spot=cone*.161*exp(-pow((y-.24)*2.58,2.));
        float seam=abs(u-.51)*span;
        float side=smoothstep(.508,.515,u);
        float panels=(1.-.69*side)*(1.-.76*exp(-seam*600.))+.13*exp(-abs(u-.516)*600.);
        float floor=1.-smoothstep(.59,.88,y);
        float halo=exp(-pow(u*2.,2.5)-pow((y-.42)*3.,2.));
        float height=mix(.18,.095,smoothstep(.7,1.3,ratio));
        float dist=length(vec2(max(0.,u-.214)*span*ratio,y-height));
        float light=.81*exp(-dist*510.)+.24*exp(-dist*53.)+.045*exp(-dist*14.);
        float wash=smoothstep(height-.005,height+.065,y)*(.047*halo+spot);
        float ceiling=exp(-abs(y-height+.007)*240.)*.023;
        float value=room+floor*(panels*(wash+ceiling)+light)*power;
        vec3 color=vec3(value)*vec3(1.035,1.,.948)+grain*(.009+value*.048);
        gl_FragColor=vec4(color*reveal,1.);
      }`,
    }),
  )
  wall.frustumCulled = false
  wall.renderOrder = -100
  scene.add(wall)
  const shelf = new T.Group()
  const slab = new T.Mesh(
    new RoundedBoxGeometry(6.6, 0.23, 2.4, 3, 0.025),
    new T.ShaderMaterial({
      uniforms: values,
      vertexShader: `varying vec3 p,n;
      void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p,n;
      uniform float power, reveal;
      float rand(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*42547.3);}
      void main(){
        float fade=exp(-pow(abs(p.x)*.38,2.6));
        float t=smoothstep(.1,.97,n.y);
        float noise=rand(floor(vec2(p.x,p.y+p.z)*450.))-.5;
        float front=.052+.037*fade+.13*p.y+.015*noise;
        float top=.083+.16*fade-.033*p.z+noise*.038;
        float edge=pow(max(0.,dot(n,normalize(vec3(0.,.65,.76)))),32.);
        float v=mix(front,top,t)+edge*(.19+.18*fade);
        gl_FragColor=vec4(vec3(v)*vec3(1.02,1.,.97)*power*reveal,1.);
      }`,
    }),
  )
  slab.position.y = -0.115
  shelf.add(slab)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(6.59, 2.39),
    new T.ShadowMaterial({ opacity: 0.055 }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.002
  shadow.receiveShadow = true
  shelf.add(shadow)
  scene.add(shelf)
  return { values, shelf }
}

export function contactShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  for (const [blur, opacity] of [
    [67, 0.99],
    [28, 0.99],
    [8, 0.97],
  ]) {
    ctx.filter = 'blur(' + blur + 'px)'
    ctx.globalAlpha = opacity
    ctx.beginPath()
    ctx.ellipse(536, 262, 367, 131, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const texture = new T.CanvasTexture(canvas)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(5.35, 2.675),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.004
  return shadow
}
