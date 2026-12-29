// Renders the empty sneaker cabinet by following light through its compartments.
// Each shape gets three pictures in public/studio: cabinet-<shape>-idle.webp and
// -lit.webp under white light, and -glow.webp, a mask of where the accent light
// falls. Run npm run cabinet, or add a shape to make only that one.
import { chromium } from 'playwright-core'
import { readFile, writeFile } from 'node:fs/promises'

// Width for a height of 72.5. Compact is the cabinet in the room, tall is for
// phones and wide for phones on their side.
const shapes = { compact: 60, tall: 48.7, wide: 116 }
const chosen = process.argv[2] ? [process.argv[2]] : Object.keys(shapes)
if (!chosen.every((id) => shapes[id])) throw Error('Shapes: ' + Object.keys(shapes).join(', '))

const vertex = `#version 300 es
in vec2 at; void main() { gl_Position = vec4(at, 0, 1); }`
const trace = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D before, walnut;
uniform vec2 size; uniform float W, pass, spot, strip, accent;
out vec4 color;
const float H = 72.5, frame = 2.2, wall = .9, rise = 22.1, deep = 9., PI = 3.14159265;
uint seed;
float rnd() {
  seed = seed * 747796405u + 2891336453u;
  uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u;
  return float((w >> 22u) ^ w) / 4294967296.;
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float grain(vec2 p) { return noise(p * 1.3) * .3 + noise(p * 6. + 7.) * .35 + noise(p * 15. + 3.) * .35; }

float cw, pw;
vec3 low, high;               // the platform
const float bed = 3.2;        // height of its top
// Distance to the platform from outside, and the side that was hit.
float platform(vec3 o, vec3 d, out vec3 n) {
  vec3 a = (low - o) / d, b = (high - o) / d, s = min(a, b), l = max(a, b);
  float t = max(max(s.x, s.y), s.z);
  n = -sign(d) * vec3(equal(s, vec3(t)));
  return t > 1e-3 && t < min(min(l.x, l.y), l.z) ? t : 1e9;
}
// The compartment seen from inside. Rays that leave through the front get away.
float room(vec3 o, vec3 d, out vec3 n) {
  vec3 l = max((vec3(-cw / 2., 0, -deep) - o) / d, (vec3(cw / 2., rise, 0) - o) / d);
  float t = min(min(l.x, l.y), l.z);
  n = -sign(d) * vec3(equal(l, vec3(t)));
  return t;
}
bool clear(vec3 o, vec3 to) {
  vec3 n; float t = platform(o, to - o, n);
  return t > .999;
}
vec3 around(vec3 n) {
  float a = 2. * PI * rnd(), z = 2. * rnd() - 1.;
  return normalize(n + vec3(sqrt(1. - z * z) * vec2(cos(a), sin(a)), z) * .999);
}
const vec3 warm = vec3(1., .8, .58);
vec3 lamp() { return vec3(0, rise - .05, -3.9); }
vec3 direct(vec3 p, vec3 n) {
  vec3 sum = vec3(0);
  if (spot > 0.) {
    float a = 2. * PI * rnd(), r = .8 * sqrt(rnd());
    vec3 q = lamp() + vec3(cos(a) * r, 0, sin(a) * r), l = q - p;
    float d2 = dot(l, l); l /= sqrt(d2);
    // A focused cone inside a softer one, tipped slightly to the back.
    float c = max(0., dot(l, normalize(vec3(0, 1, .2))));
    if (dot(n, l) > 0. && clear(p, q))
      sum += warm * spot * (pow(c, 9.) + .16 * pow(c, 2.)) * dot(n, l) / (d2 + 3.);
  }
  float under = strip + accent;
  if (under > 0.) {
    // Beneath the platform near its front, washing the shelf.
    vec3 q = vec3((rnd() - .5) * (pw - 1.6), low.y - .02, high.z - .5 - rnd() * .3), l = q - p;
    float d2 = dot(l, l); l /= sqrt(d2);
    if (dot(n, l) > 0. && l.y > 0. && clear(p, q))
      sum += mix(warm, vec3(1), accent) * under * 11. * dot(n, l) * l.y / (d2 + .12);
  }
  if (accent > 0.) {
    // Hidden behind the platform, grazing up the back.
    vec3 q = vec3((rnd() - .5) * (pw - 1.), bed - .5, low.z - .35), l = q - p;
    float d2 = dot(l, l); l /= sqrt(d2);
    if (dot(n, l) > 0. && l.y < 0. && clear(p, q))
      sum += vec3(accent) * 34. * dot(n, l) * (abs(n.x) > .5 ? .12 : 1.) * pow(-l.y, 1.6) / pow(d2 + 1.2, .72);
  }
  return sum;
}
vec3 inside(vec3 o, vec3 d) {
  vec3 light = vec3(0), carry = vec3(1);
  for (int bounce = 0; bounce < 4; bounce++) {
    vec3 n, m;
    float t = room(o, d, n), u = platform(o, d, m);
    bool on = u < t;
    if (on) { t = u; n = m; }
    vec3 p = o + d * t, tint;
    if (!on && n.z < -.5) { light += carry * (1. - accent) * vec3(.034, .029, .025); break; }
    if (on) {
      tint = vec3(.088, .08, .074) * (.85 + .3 * noise(p.xz * vec2(1.5, 14.)));
      if (n.z > .5) {
        // A small brass plate with two pins. It catches the lamp of the shelf below.
        vec2 q = abs(p.xy - vec2(0, (low.y + high.y) / 2.));
        float edge = max(q.x - 1.55, q.y - .42);
        if (edge < 0.) {
          float pin = smoothstep(.1, .06, length(q - vec2(1.28, 0)));
          float sheen = .55 + .45 * cos((p.x + .5) * 1.5) + .12 * noise(p.xy * vec2(3, 40));
          tint = vec3(.52, .35, .15);
          light += carry * tint * (1. - accent) * (.1 + .16 * spot / 1000.) * sheen
            * (1. - .6 * pin) * (edge > -.09 ? 1.7 : 1.);
        } else {
          tint *= 1. + .8 * smoothstep(.12, 0., high.y - p.y);
          light += carry * (1. - accent) * vec3(.016, .0138, .0118) * (.4 + .6 * (p.y - low.y) / 2.3);
        }
      }
    } else if (n.z > .5) {
      // Dark suede. Uneven nap turns the surface a little.
      vec2 e = vec2(.05, 0), q = p.xy;
      float g = grain(q);
      n = normalize(vec3((g - grain(q + e)) * .75, (g - grain(q + e.yx)) * .75, 1));
      tint = vec3(.115, .1, .088) * (.72 + .56 * g);
    } else if (n.y < -.5) {
      vec2 q = p.xz - lamp().xz; float r = length(q);
      if (r < 1.35 && bounce == 0) {
        light += (1. - accent) * (r < .95 ? vec3(2.4, 1.9, 1.25) * (.35 + spot / 900.) : vec3(.2, .15, .1) * (.3 + spot / 900.));
        break;
      }
      tint = vec3(.085, .075, .067);
    } else if (n.y > .5) tint = vec3(.2, .155, .12) * (.8 + .4 * noise(p.xz * vec2(.9, 9.)));
    else tint = vec3(.13, .112, .096) * (.86 + .28 * noise(p.zy * vec2(9., .6)));
    carry *= tint;
    p += n * 2e-3;
    light += carry * direct(p, n);
    o = p; d = around(n);
  }
  return light;
}
vec3 wood(vec2 p) {
  vec3 c = texture(walnut, p / vec2(64., 50.)).rgb; return c * c;
}
void main() {
  seed = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(pass) * 26699u + 1u;
  cw = (W - 2. * frame - wall) / 2.; pw = min(cw * .9, 36.);
  low = vec3(-pw / 2., .95, -7.3); high = vec3(pw / 2., bed, -.5);
  vec3 sum = vec3(0);
  for (int i = 0; i < 6; i++) {
    vec2 P = (gl_FragCoord.xy + vec2(rnd(), rnd()) - .5) / size * vec2(W, H);
    float side = P.x < W / 2. ? -1. : 1.;
    float row = clamp(floor((P.y - frame + wall / 2.) / (rise + wall)), 0., 2.);
    vec2 p = P - vec2(W / 2. + side * (cw + wall) / 2., frame + row * (rise + wall));
    vec2 out2 = vec2(abs(p.x) - cw / 2., max(-p.y, p.y - rise));
    if (max(out2.x, out2.y) < 0.) {
      // Each compartment is seen from just above its platform.
      vec3 eye = vec3(-side * min(cw * .3, 9.), bed + 9.6, 62);
      vec3 d = normalize(vec3(p, 0) - eye);
      sum += inside(vec3(p, -1e-3), d);
      continue;
    }
    vec2 edge = min(P, vec2(W, H) - P);
    float e = min(edge.x, edge.y);
    vec3 c;
    if (e < 1.45) {
      // Walnut trim with mitred corners and rounded edges.
      bool upright = edge.x < edge.y;
      c = wood(upright ? P + 11. : P.yx + 23.) * vec3(.2, .185, .18);
      c *= .5 + .75 * smoothstep(0., .3, e) - .55 * smoothstep(1.15, 1.45, e);
      c += vec3(.045, .032, .022) * smoothstep(.22, .0, abs(e - .22)) * (upright ? .6 : 1.);
      c *= smoothstep(.0, .09, abs(edge.x - edge.y)) * .5 + .5;
    } else {
      // Bronze edges with a fine bright line where the light grazes them.
      bool upright = e < frame ? edge.x < edge.y : out2.x > out2.y;
      float brushed = noise(upright ? P * vec2(30., .5) : P * vec2(.5, 30.));
      c = vec3(.034, .029, .025) * (.8 + .4 * brushed);
      float inner = -max(-out2.x, -out2.y);
      inner = max(out2.x, out2.y);
      float near = exp(-pow((upright ? p.y - rise * .62 : p.x) / (upright ? 7. : pw * .3), 2.));
      c += vec3(.16, .108, .06) * near * smoothstep(.16, .02, inner) * (.25 + spot / 1000.);
      if (e < frame) c += vec3(.05, .038, .027) * smoothstep(.09, .0, abs(e - 1.62)) * (.4 + near);
    }
    sum += c * (1. - accent) * (.72 + .28 * spot / 1000.);
  }
  vec4 old = texelFetch(before, ivec2(gl_FragCoord.xy), 0);
  color = pass > 0. ? old + vec4(sum / 6., 1) : vec4(sum / 6., 1);
}`
const show = `#version 300 es
precision highp float; uniform sampler2D before; uniform vec2 size; uniform float accent; out vec4 color;
void main() {
  vec2 at = gl_FragCoord.xy; vec4 t = texelFetch(before, ivec2(at.x, at.y), 0);
  vec3 c = t.rgb / t.a;
  if (accent > 0.) { float a = 1. - exp(-c.r * 3.4); color = vec4(1, 1, 1, pow(a, .62)); return; }
  c *= 1.5; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  color = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1);
}`

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--ignore-gpu-blocklist'].concat(process.platform === 'win32' ? '--use-angle=d3d11' : []),
})
const page = await browser.newPage()
page.on('pageerror', (error) => console.error(error.message))
const walnut =
  'data:image/png;base64,' + (await readFile('assets/textures/walnut.png')).toString('base64')
for (const shape of chosen) {
  const images = await page.evaluate(render, { W: shapes[shape], walnut, vertex, trace, show })
  for (const [name, data] of Object.entries(images)) {
    const file = `public/studio/cabinet-${shape}-${name}.webp`
    const bytes = Buffer.from(data.split(',')[1], 'base64')
    await writeFile(file, bytes)
    console.log(file, Math.round(bytes.length / 1024) + ' KB')
  }
}
await browser.close()

async function render({ W, walnut, vertex, trace, show }) {
  const height = 1450
  const width = Math.round((height * W) / 72.5)
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false })
  gl.getExtension('EXT_color_buffer_float')
  const program = (fragment) => {
    const id = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(id, shader)
    }
    gl.bindAttribLocation(id, 0, 'at')
    gl.linkProgram(id)
    return id
  }
  const [tracer, viewer] = [program(trace), program(show)]
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const texture = () => {
    const id = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, id)
    return id
  }
  const targets = [0, 1].map(() => {
    const id = texture()
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, width, height)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    const buffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, id, 0)
    return [id, buffer]
  })
  const image = new Image()
  image.src = walnut
  await image.decode()
  gl.activeTexture(gl.TEXTURE1)
  texture()
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.activeTexture(gl.TEXTURE0)
  gl.viewport(0, 0, width, height)
  const set = (id, values) => {
    gl.useProgram(id)
    gl.uniform2f(gl.getUniformLocation(id, 'size'), width, height)
    for (const [name, value] of Object.entries(values))
      gl.uniform1f(gl.getUniformLocation(id, name), value)
  }
  const images = {}
  const passes = 70
  for (const [name, lights] of Object.entries({
    idle: { spot: 340, strip: 0.4, accent: 0 },
    lit: { spot: 1150, strip: 0.9, accent: 0 },
    glow: { spot: 0, strip: 0, accent: 1 },
  })) {
    set(tracer, { W, ...lights })
    gl.uniform1i(gl.getUniformLocation(tracer, 'walnut'), 1)
    for (let pass = 0; pass < passes; pass++) {
      gl.uniform1f(gl.getUniformLocation(tracer, 'pass'), pass)
      gl.bindTexture(gl.TEXTURE_2D, targets[pass % 2][0])
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[(pass + 1) % 2][1])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      // Short steps keep the rest of the computer responsive.
      if (pass % 4 === 3) {
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4))
        await new Promise((resolve) => setTimeout(resolve))
      }
    }
    set(viewer, { accent: lights.accent })
    gl.bindTexture(gl.TEXTURE_2D, targets[passes % 2][0])
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    // The glow is soft, so half the size is plenty.
    const scale = name === 'glow' ? 0.5 : 1
    const copy = Object.assign(document.createElement('canvas'), {
      width: width * scale,
      height: height * scale,
    })
    const context = copy.getContext('2d')
    context.imageSmoothingQuality = 'high'
    context.drawImage(canvas, 0, 0, copy.width, copy.height)
    images[name] = copy.toDataURL('image/webp', name === 'glow' ? 0.7 : 0.86)
  }
  return images
}
