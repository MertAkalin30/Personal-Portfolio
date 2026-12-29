// Renders the engravings of the travel journal as ink on a clear background.
// The land is real relief, shaded with hatching like a plate in an old atlas.
// Run npm run engravings, or with names from the list below for only those.
import { chromium } from 'playwright-core'
import { mkdir, writeFile } from 'node:fs/promises'

const [width, height] = [1600, 1060]
// Trees are a side of the picture, or stands of [from, to, base, height, count]
// in pixels. A tint colors the water, the ice and the trees like a plate that
// was painted by hand.
const plates = {
  'alps-wide': { land: 0, eye: [0.3, 1.05, -6], aim: [0.02, 0.13], lens: 1.62, trees: 'both' },
  alps: { land: 0, eye: [-2.7, 0.95, -4.6], aim: [0.36, 0.17], lens: 1.62, trees: 'left' },
  'fjord-wide': { land: 1, eye: [0.2, 1.35, -7], aim: [0, 0.09], lens: 1.6, boat: [0.53, 0.77, 1] },
  fjord: { land: 1, eye: [-0.5, 0.75, -5.4], aim: [0.1, 0.17], lens: 1.55, boat: [0.6, 0.83, 1.3] },
  'patagonia-wide': {
    land: 2,
    eye: [0.2, 1.25, -6.4],
    aim: [0.02, 0.11],
    lens: 1.5,
    tint: '#4fa9a3',
  },
  patagonia: { land: 2, eye: [-1.5, 1, -5], aim: [0.17, 0.17], lens: 1.36, tint: '#4fa9a3' },
  'tahoe-wide': {
    land: 3,
    eye: [0, 1.5, -6.6],
    aim: [0, 0.0],
    lens: 1.6,
    tint: '#4d83a8',
    trees: [
      [130, 420, 850, 330, 9],
      [1210, 1470, 850, 300, 8],
    ],
  },
  tahoe: {
    land: 3,
    eye: [0.6, 1.25, -6],
    aim: [0.02, 0.02],
    lens: 1.5,
    tint: '#4d83a8',
    trees: [[1120, 1470, 880, 470, 9]],
  },
}

const common = `#version 300 es
precision highp float;
uniform vec2 size, aim; uniform vec3 eye; uniform float lens; uniform int land; uniform sampler2D map; uniform bool wash; uniform vec3 tint; out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 x) {
  vec2 p = floor(x), w = fract(x), u = w * w * (3. - 2. * w);
  return mix(mix(hash(p), hash(p + vec2(1, 0)), u.x), mix(hash(p + vec2(0, 1)), hash(p + 1.), u.x), u.y);
}
// The glacier: 1 on the ice, 0 on the rock beside it.
float ice(vec2 p) {
  if (land != 2) return 0.;
  float course = 1. + .3 * sin(p.y * .9 + .4) - .1 * p.y;
  return smoothstep(.1, -.1, abs(p.x - course) - (.5 + .07 * p.y + .22 * noise(p * 2.6))) * smoothstep(-.1, 0., p.y) * smoothstep(5.2, 4.2, p.y);
}
// Distance to the nearest crevasse.
float crevasse(vec2 p) {
  return abs(fract(p.y * 2.3 + .9 * noise(p * 2.2) + .35 * sin(p.x * 3.)) - .5);
}
`
// The land is worked out once, as a map of heights, and then drawn from that.
const survey =
  common +
  `float ridged(vec2 p) {
  float sum = 0., size = .5, last = 1.;
  for (int i = 0; i < 6; i++) {
    float n = 1. - abs(2. * noise(p) - 1.); n *= n;
    sum += n * size * last; last = clamp(n * 1.6, 0., 1.); size *= .5; p = mat2(1.6, -1.2, 1.2, 1.6) * p + 5.3;
  }
  return sum;
}
// A summit with a few flat faces that meet in sharp edges.
float peak(vec2 p, vec2 at, float tall, float steep, float turn, float seed) {
  vec2 q = p - at; q += .26 * (vec2(noise(p * 1.7 + seed), noise(p * 1.7 + seed + 9.)) - .5);
  float d = 0.;
  for (int i = 0; i < 4; i++) {
    float a = turn + float(i) * 1.5708 + .5 * (hash(vec2(seed, float(i))) - .5);
    d = max(d, dot(q, vec2(cos(a), sin(a))) * (.8 + .5 * hash(vec2(float(i), seed))));
  }
  return tall - steep * pow(d, .86);
}
float relief(vec2 p) {
  float h;
  if (land == 0) {
    h = peak(p, vec2(.55, 2.6), 3.05, 1.75, .62, 3.);
    h = max(h, peak(p, vec2(-1.5, 3.4), 2.25, 1.5, .3, 7.));
    h = max(h, peak(p, vec2(2.6, 3.6), 2.3, 1.5, .9, 12.));
    h = max(h, peak(p, vec2(-3.6, 4.6), 2.55, 1.35, .5, 21.));
    h = max(h, peak(p, vec2(4.9, 5.2), 2.5, 1.3, .2, 25.));
    h = max(h, peak(p, vec2(-.4, 6.4), 2.75, 1.2, .7, 31.));
    h = max(h, peak(p, vec2(-2.3, 1.5), .95, .95, .8, 41.));
    h = max(h, peak(p, vec2(2.3, 1.3), 1., .95, .1, 47.));
    h += ((ridged(p * 1.15 + 2.) - .42) * .95 + (ridged(p * 4.3) - .4) * .16) * smoothstep(-.4, 1.2, h);
    // A quiet meadow in front.
    float floor_ = .1 + .12 * noise(p * .9);
    h = mix(floor_, max(h, floor_), smoothstep(-1.4, .9, p.y + .35 * sin(p.x * 1.3)));
  } else if (land == 2) {
    // Granite towers over a broad ridge, with a glacier down to the lake.
    h = peak(p, vec2(-.2, 6.), 2.5, .8, .4, 5.);
    h = max(h, peak(p, vec2(-4.6, 5.4), 2.5, .95, .2, 9.));
    h = max(h, peak(p, vec2(4.8, 5.6), 2.7, .95, .7, 13.));
    h = max(h, peak(p, vec2(-2.4, 2.5), 1.5, .95, .3, 17.));
    h = max(h, peak(p, vec2(-.5, 3.3), 1.5, .95, .7, 37.));
    h = max(h, peak(p, vec2(2.9, 2.9), 1.75, .95, .9, 23.));
    h += (ridged(p * 1.2 + 7.) - .42) * .8 * smoothstep(0., 1.2, h);
    float towers = peak(p, vec2(-.35, 5.6), 4.35, 3.6, .5, 3.);
    towers = max(towers, peak(p, vec2(-1.35, 5.8), 3.6, 3.6, .2, 8.));
    towers = max(towers, peak(p, vec2(.75, 5.9), 3.75, 3.9, .8, 12.));
    towers = max(towers, peak(p, vec2(-2.15, 6.), 3., 3.4, .6, 27.));
    towers = max(towers, peak(p, vec2(1.6, 6.1), 3.1, 3.6, .3, 31.));
    towers += (ridged(p * vec2(2.4, 1.2)) - .4) * .34;
    h = max(h, towers);
    float bank = p.y + .35 * sin(p.x * .9 + 1.) + .3 * noise(p * 1.4);
    h = mix(-.3, max(h, .08 + .26 * noise(p * vec2(1.6, 2.2)) * noise(p * 5.)), smoothstep(-.35, .35, bank));
    // The ice steps down in crevasses and breaks off at the water.
    h = mix(h, .2 + .05 * max(p.y, 0.) + .045 * p.y * p.y + .05 * smoothstep(0., .2, crevasse(p)) + .05 * noise(p * 5.), ice(p));
  } else if (land == 3) {
    // A long low range beyond a wide lake.
    h = peak(p, vec2(-5.6, 10.6), 1.9, .5, .3, 5.);
    h = max(h, peak(p, vec2(-1.7, 11.4), 2.15, .6, .7, 9.));
    h = max(h, peak(p, vec2(2.4, 11.), 1.75, .5, .2, 14.));
    h = max(h, peak(p, vec2(6.4, 10.4), 2.1, .55, .6, 19.));
    h += (ridged(p * .8 + 3.) - .42) * .8 * smoothstep(0., 1., h);
    h = mix(-.3, max(h, .06), smoothstep(6.6, 7.6, p.y + .5 * sin(p.x * .8) + .5 * noise(p)));
    // Round boulders in the shallows, off a wooded bank on either side.
    h = max(h, .16 * smoothstep(1.7, 2.3, abs(p.x) + .4 * noise(p * 1.6)) * smoothstep(-1.2, -1.7, p.y) + .05 * noise(p * 6.) - .06);
    for (int i = 0; i < 34; i++) {
      float k = float(i);
      vec2 at = vec2(mix(-3.1, 3.1, hash(vec2(k, 3.))), mix(-3.7, -1.5, hash(vec2(k, 8.))));
      if (abs(at.x) < 1.1) at.x += at.x < 0. ? -1. : 1.;
      float wide = mix(.09, .36, pow(hash(vec2(k, 5.)), 1.6));
      vec2 q = (p - at) * vec2(.8, 1.1); q += .07 * (vec2(noise(p * 3. + k), noise(p * 3. + k + 5.)) - .5);
      float over = 1. - dot(q, q) / (wide * wide);
      if (over > 0.) h = max(h, wide * (.95 * sqrt(over) - .22));
    }
  } else {
    // Two walls of rock along a winding arm of the sea, open water in front.
    float course = .5 * sin(p.y * .5 - .2) + .1 * sin(p.y * 1.7);
    float side = p.x - course;
    float out_ = abs(side) - (.85 + .02 * p.y + .22 * noise(p * vec2(.6, 1.1) + 2.)) - 1.6 * smoothstep(side > 0. ? 1.2 : .2, side > 0. ? -2.6 : -3.4, p.y);
    float wall = 2.3 * (1. - exp(-max(out_, 0.) * 1.5)) * (.62 + .75 * noise(p * vec2(.5, .75) + (side > 0. ? 3. : 11.)));
    h = out_ < 0. ? out_ * 2. : wall;
    float in_ = smoothstep(0., .7, out_);
    h = max(h, mix(h, peak(p, vec2(-2.5, 2.2), 3.1, 1.4, .5, 3.), in_));
    h = max(h, mix(h, peak(p, vec2(2.7, 3.2), 3.3, 1.4, .3, 8.), in_));
    h = max(h, mix(h, peak(p, vec2(-2.2, 6.4), 3.3, 1.3, .8, 33.), in_));
    h = max(h, peak(p, vec2(.7, 11.), 3.5, 1.15, .6, 15.));
    h = max(h, peak(p, vec2(-1.6, 12.5), 3.1, 1.1, .2, 19.));
    h += (ridged(p * vec2(1.3, 1.5) + 4.) - .4) * .85 * smoothstep(.02, .8, h);
  }
  return h;
}
void main() { color = vec4(relief(gl_FragCoord.xy / 2048. * vec2(20., 24.) - vec2(10., 6.)), 0, 0, 1); }`
const fragment =
  common +
  `float relief(vec2 p) { return textureLod(map, (p + vec2(10., 6.)) / vec2(20., 24.), 0.).r; }
bool march(vec3 o, vec3 d, float from, out float t) {
  t = from;
  for (int i = 0; i < (land == 2 ? 500 : 200); i++) {
    vec3 p = o + d * t; float gap = p.y - relief(p.xz);
    if (gap < .0006 * t) return true;
    t += max(.003 * t, gap * (land == 2 ? .16 : .4)); if (t > 26. || p.y > 5.) break;
  }
  return false;
}
vec3 facing(vec2 p, float e) {
  return normalize(vec3(relief(p - vec2(e, 0)) - relief(p + vec2(e, 0)), 2. * e, relief(p - vec2(0, e)) - relief(p + vec2(0, e))));
}
// How dark the land is: 0 is bare paper.
float tone(vec3 p, vec3 n, float t) {
  vec3 sun = normalize(land == 0 || land == 2 ? vec3(-.72, .5, -.42) : vec3(-.5, .62, -.62));
  float dark = .84 * (1. - smoothstep(-.12, .98, dot(n, sun)));
  // Gullies are deeper than the land around them.
  float deep = 0.;
  for (int i = 0; i < 8; i++) { float a = float(i) * .785; deep += relief(p.xz + .1 * vec2(cos(a), sin(a))); }
  dark += clamp((deep / 8. - p.y) * 5.5, -.22, .4);
  if (land == 3) {
    // Granite is grey all over, and forest covers the foot of the far range.
    if (t < 7.) return clamp(.16 + 1.05 * dark, 0., .84);
    dark = dark * 1.5 + .75 * smoothstep(.75, .2, p.y + .5 * noise(p.xz * 1.6));
    return clamp(dark, 0., .8) * .72;
  }
  dark = mix(dark, .12 + .75 * smoothstep(.2, .03, crevasse(p.xz)), .9 * ice(p.xz));
  // Snow and meadows stay almost bare.
  dark *= mix(1., .45, smoothstep(.66, .9, n.y));
  return clamp(dark, 0., .84) * mix(1., .38, smoothstep(6., 18., t));
}
float strokes(vec2 v, float angle, float gap, float ink) {
  vec2 across = vec2(-sin(angle), cos(angle)), along = vec2(cos(angle), sin(angle));
  float at = dot(v, across) / gap + .7 * (noise(v * 9.) - .5) + .2 * (noise(v * 40.) - .5);
  // Each line swells and thins a little, and is lifted now and then.
  float row = floor(at); ink *= .82 + .36 * noise(vec2(dot(v, along) * 26., row * 3.7));
  float far = abs(fract(at) - .5) * 2., edge = 2.2 / (gap * size.x);
  return ink < .05 ? 0. : 1. - smoothstep(ink - edge, ink + edge, far);
}
void main() {
  vec2 v = (gl_FragCoord.xy - size * .5) / size.x;
  vec3 d = normalize(vec3(v + aim * .5, lens * .5));
  float t, gap = 1. / 165., ink = 0.;
  bool hit = march(eye, d, .4, t);
  float shore = land > 0 && d.y < 0. ? -eye.y / d.y : 1e3;
  // The picture fades into the paper with an uneven edge.
  vec2 r = abs(v) / vec2(.5, .5 * size.y / size.x);
  float worn = .22 * (noise(v * 11.) - .5) + .12 * (noise(v * 37.) - .5);
  float fade = smoothstep(.98, .66, r.x + worn) * smoothstep(.98, .66, (v.y < 0. ? r.y : r.y * .8) + worn);
  if (shore < t) {
    // Still water: level lines, darker where the cliffs are mirrored.
    vec3 p = eye + d * shore; float away;
    vec3 up = normalize(vec3(d.x + .02 * (noise(p.xz * 14.) - .5), -d.y, d.z)); float s;
    float dark = .1;
    if (march(p + vec3(0, .01, 0), up, .03, s)) { vec3 q = p + up * s; dark = .2 + .52 * tone(q, facing(q.xz, .012), shore + s); }
    ink = strokes(v + vec2(0, .002 * noise(v * vec2(30., 9.))), 0., gap * 1.15, dark * .85 * fade);
  } else if (hit) {
    vec3 p = eye + d * t; float e = .0055 * t;
    vec3 n = facing(p.xz, e), broad = facing(p.xz, .09);
    float dark = tone(p, n, t);
    // Lines run down the slope, so each face has a direction of its own.
    float lean = clamp(broad.x * 1.25, -1., 1.);
    float angle = lean > 0. ? -1.02 : 1.05; if (abs(lean) < .16) angle = -1.35;
    if (broad.y > .84) angle = .12 * sign(lean);
    ink = strokes(v, angle, gap, smoothstep(.1, 1.05, dark) * .8 * fade);
    ink = max(ink, strokes(v, angle + .8, gap * 1.1, smoothstep(.6, 1.2, dark) * .62 * fade));
    // Outlines where one ridge stands in front of another.
    float step_ = 0.;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(i == 0 ? 1. : i == 1 ? -1. : 0., i == 2 ? 1. : i == 3 ? -1. : 0.) * 2.3 / size.x;
      float u; bool there = march(eye, normalize(vec3(v + o + aim * .5, lens * .5)), max(.4, t * .8), u);
      step_ = max(step_, there ? smoothstep(.05, .16, (u - t) / t) : 1.);
    }
    ink = max(ink, step(.4, fade) * step_ * mix(1., .55, smoothstep(5., 16., t)));
    if (land > 0 && p.y < (land == 3 ? min(.014, .0016 * t) : .014)) ink = step(.4, fade);
  }
  if (wash) {
    // Thin watercolor, uneven like a brush left it.
    float wet = fade * (.75 + .4 * noise(v * vec2(9., 26.)));
    vec3 q = eye + d * t;
    float lake = shore < t ? (land == 2 ? .62 : .5) * mix(1., .55, smoothstep(.0, .22, -v.y + aim.y * -.5)) : 0.;
    float cold = hit && shore >= t ? .2 * ice(q.xz) : 0.;
    float a = clamp((lake + cold) * wet, 0., 1.);
    color = vec4(tint * a, a);
    return;
  }
  color = vec4(ink);
}`

const wanted = process.argv.slice(2)
const names = wanted.length ? wanted : Object.keys(plates)
await mkdir('public/atlas', { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--ignore-gpu-blocklist'].concat(process.platform === 'win32' ? '--use-angle=d3d11' : []),
})
const page = await browser.newPage()
page.on('pageerror', (error) => console.error(error.message))
for (const name of names) {
  const data = await page.evaluate(
    async ({ survey, fragment, plate, width, height }) => {
      const canvas = Object.assign(document.createElement('canvas'), { width, height })
      const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, alpha: true })
      gl.getExtension('EXT_color_buffer_float')
      gl.getExtension('OES_texture_float_linear')
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      function use(source) {
        const program = gl.createProgram()
        for (const [type, text] of [
          [
            gl.VERTEX_SHADER,
            '#version 300 es\nin vec2 at; void main() { gl_Position = vec4(at, 0, 1); }',
          ],
          [gl.FRAGMENT_SHADER, source],
        ]) {
          const shader = gl.createShader(type)
          gl.shaderSource(shader, text)
          gl.compileShader(shader)
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(shader))
          gl.attachShader(program, shader)
        }
        gl.linkProgram(program)
        gl.useProgram(program)
        const at = gl.getAttribLocation(program, 'at')
        gl.enableVertexAttribArray(at)
        gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
        const place = (key) => gl.getUniformLocation(program, key)
        gl.uniform2f(place('size'), width, height)
        gl.uniform2f(place('aim'), ...plate.aim)
        gl.uniform3f(place('eye'), ...plate.eye)
        gl.uniform1f(place('lens'), plate.lens)
        gl.uniform1i(place('land'), plate.land)
        if (plate.tint)
          gl.uniform3f(
            place('tint'),
            ...[1, 3, 5].map((i) => parseInt(plate.tint.slice(i, i + 2), 16) / 255),
          )
        return place('wash')
      }
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, 2048, 2048)
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR)
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE)
      const target = gl.createFramebuffer()
      const map = gl.getParameter(gl.TEXTURE_BINDING_2D)
      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0)
      gl.viewport(0, 0, 2048, 2048)
      use(survey)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.bindTexture(gl.TEXTURE_2D, map)
      gl.viewport(0, 0, width, height)
      const wash = use(fragment)
      gl.enable(gl.SCISSOR_TEST)
      async function print() {
        const copy = Object.assign(document.createElement('canvas'), { width, height })
        const pen = copy.getContext('2d')
        // Small tiles keep the computer responsive.
        for (let y = 0; y < height; y += 106) {
          for (let x = 0; x < width; x += 160) {
            gl.scissor(x, y, 160, 106)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
          }
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
          await new Promise((resolve) => setTimeout(resolve))
        }
        pen.drawImage(canvas, 0, 0)
        return pen
      }
      const pen = await print()
      let paint
      if (plate.tint) {
        gl.uniform1i(wash, 1)
        paint = await print()
      }

      // Trees and the boat are cut by hand on top.
      const sheet = pen.canvas
      pen.lineCap = pen.lineJoin = 'round'
      let seed = 11
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      const line = (...points) => {
        pen.beginPath()
        points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)))
        pen.stroke()
      }
      function pine(x, y, tall) {
        const half = tall * (0.17 + random() * 0.04)
        const shape = new Path2D(`M${x} ${y - tall}L${x + half} ${y}H${x - half}Z`)
        for (const layer of [pen, paint]) {
          if (!layer) continue
          layer.globalCompositeOperation = 'destination-out'
          layer.fill(shape)
          layer.globalCompositeOperation = 'source-over'
        }
        if (paint) {
          paint.fillStyle = '#5f7f5a66'
          paint.fill(shape)
        }
        pen.lineWidth = 3
        line([x, y - tall * 1.03], [x, y + tall * 0.03])
        const rows = Math.round(tall / 7.5)
        for (let i = 1; i <= rows; i++) {
          const down = y - tall + (tall * i) / (rows + 0.4)
          for (const side of [-1, 1]) {
            const reach = half * (i / rows) ** 0.85 * (0.72 + random() * 0.5)
            const drop = reach * (0.3 + random() * 0.2)
            // The far side from the light is cut heavier.
            pen.lineWidth = side > 0 ? 3.6 : 1.7
            line(
              [x, down - 3],
              [x + side * reach * 0.6, down + drop * 0.45],
              [x + side * reach, down + drop],
            )
            if (side > 0) line([x + 2, down + 2], [x + reach * 0.62, down + drop + 1])
          }
        }
      }
      const grove = (from, to, base, tall, count) =>
        Array.from({ length: count }, (_, i) => {
          const t = (i + 0.2 + random() * 0.6) / count
          // Taller in the middle of a stand, with loose edges.
          const size = 0.45 + 0.55 * Math.sin(Math.PI * t) ** 0.6
          return [
            from + (to - from) * t,
            base + (random() - 0.5) * 46,
            tall * size * (0.72 + random() * 0.5),
          ]
        })
      const trees = []
      if (plate.trees === 'both')
        trees.push(...grove(170, 640, 880, 150, 24), ...grove(1010, 1440, 892, 168, 22))
      if (plate.trees === 'left')
        trees.push(...grove(170, 800, 896, 176, 30), ...grove(1190, 1430, 868, 104, 11))
      const wood = trees.length
      if (Array.isArray(plate.trees)) plate.trees.forEach((stand) => trees.push(...grove(...stand)))
      // Loose ground below them.
      pen.strokeStyle = '#000'
      for (let i = 0; wood && i < 34; i++) {
        const y = 868 + random() * 80
        const x = 800 + (random() - 0.5) * 1080 * (1 - (y - 868) / 150)
        const long = 26 + random() * 110
        pen.lineWidth = 1.6 + random() * 1.4
        line([x - long, y], [x, y - 2 + random() * 4], [x + long * 0.8, y])
      }
      trees.sort((a, b) => a[1] - b[1]).forEach((tree) => pine(...tree))
      if (plate.boat) {
        const [x, y, scale] = plate.boat
        pen.save()
        pen.translate(x * width, y * height)
        pen.scale(scale, scale)
        pen.globalCompositeOperation = 'destination-out'
        pen.lineWidth = 9
        for (const shape of ['M-46 0L-34 17H33L48-4Z', 'M3-84L38-10H3Z', 'M-3-74L-32-10H-3Z']) {
          pen.fill(new Path2D(shape))
          pen.stroke(new Path2D(shape))
        }
        pen.globalCompositeOperation = 'source-over'
        pen.lineWidth = 2.6
        line([-44, 0], [-34, 15], [32, 15], [46, -3], [-44, 0])
        for (let i = 0; i < 4; i++) line([-39 + i * 2, 3.5 + i * 3.2], [42 - i * 3, 2 + i * 3.4])
        line([0, 0], [0, -84])
        line([3, -80], [34, -12], [3, -10], [3, -80])
        for (let i = 0; i < 7; i++) line([5, -62 + i * 7.5], [9 + i * 3.4, -60 + i * 7.5])
        line([-3, -70], [-28, -12], [-3, -10])
        for (let i = 0; i < 5; i++) line([-40 + i * 6, 24 + i * 6], [44 - i * 9, 24 + i * 6])
        pen.restore()
      }
      // One color of ink throughout.
      pen.globalCompositeOperation = 'source-in'
      pen.fillStyle = '#2b2a27'
      pen.fillRect(0, 0, width, height)
      if (paint) {
        pen.globalCompositeOperation = 'destination-over'
        pen.drawImage(paint.canvas, 0, 0)
      }
      // Trim the bare paper around the drawing.
      const { data } = pen.getImageData(0, 0, width, height)
      let [left, top, right, bottom] = [width, height, 0, 0]
      for (let y = 0; y < height; y += 2)
        for (let x = 0; x < width; x += 2)
          if (data[(y * width + x) * 4 + 3] > (paint ? 8 : 60)) {
            left = Math.min(left, x)
            right = Math.max(right, x)
            top = Math.min(top, y)
            bottom = Math.max(bottom, y)
          }
      const cut = Object.assign(document.createElement('canvas'), {
        width: right - left + 4,
        height: bottom - top + 4,
      })
      cut.getContext('2d').drawImage(sheet, -left + 1, -top + 1)
      return cut.toDataURL('image/webp', 0.72)
    },
    { survey, fragment, plate: plates[name], width, height },
  )
  await writeFile(`public/atlas/${name}.webp`, Buffer.from(data.split(',')[1], 'base64'))
}
if (process.env.PREVIEW) {
  await page.setViewportSize({ width: 1600, height: 1060 })
  await page.setContent(
    '<body style="margin:0;background:#f4ecda;display:grid;grid-template-columns:1fr 1fr"></body>',
  )
  for (const name of names) {
    const { readFile } = await import('node:fs/promises')
    const src =
      'data:image/webp;base64,' + (await readFile(`public/atlas/${name}.webp`)).toString('base64')
    await page.evaluate(
      (src) => document.body.append(Object.assign(new Image(), { src, style: 'width:100%' })),
      src,
    )
  }
  await page.waitForTimeout(300)
  await page.screenshot({ path: process.env.PREVIEW })
}
await browser.close()
