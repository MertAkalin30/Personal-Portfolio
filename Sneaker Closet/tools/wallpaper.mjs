// Renders the wallpaper of the computer on the desk: mountain ranges in fog
// at blue hour. Run node tools/wallpaper.mjs.
import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'

const fragment = `#version 300 es
precision highp float;
uniform vec2 size, jitter; out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
vec3 noise(vec2 x) {   // value and slope
  vec2 p = floor(x), w = fract(x), u = w * w * w * (w * (w * 6. - 15.) + 10.), du = 30. * w * w * (w * (w - 2.) + 1.);
  float a = hash(p), b = hash(p + vec2(1, 0)), c = hash(p + vec2(0, 1)), d = hash(p + 1.);
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y,
    du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
float fbm(vec2 p) {
  float sum = 0., size = .5;
  for (int i = 0; i < 6; i++) { sum += size * noise(p).x; size *= .5; p = mat2(1.6, -1.2, 1.2, 1.6) * p + 3.7; }
  return sum;
}
// The outline of one range: sharp summits, finer and finer along the slopes.
float ridge(float x, float seed) {
  float sum = 0., size = .5, last = 1.;
  for (int i = 0; i < 8; i++) {
    float n = 1. - abs(2. * noise(vec2(x, seed + float(i) * 7.3)).x - 1.);
    n *= n; sum += n * size * mix(1., last, .7); last = n; size *= .47; x = x * 2.07 + 11.3;
  }
  return sum;
}
vec3 sky(vec2 v) {
  float h = max(v.y + .12, 0.), to = exp(-pow((v.x - .34) * 1.35, 2.));
  vec3 c = mix(vec3(.026, .075, .165), vec3(.003, .008, .024), 1. - exp(-h * 4.2));
  c += vec3(.05, .125, .25) * exp(-h * 6.5) * (.35 + .65 * to);
  c += vec3(.42, .2, .085) * exp(-h * 15.) * to * .8;
  float veil = fbm(vec2(v.x * 1.5 + v.y * 1.2, v.y * 7.) + 5.);
  c += vec3(.035, .065, .12) * smoothstep(.46, .8, veil) * exp(-h * 3.6);
  vec2 q = v * 95., cell = floor(q);
  float r = hash(cell + 17.);
  float star = exp(-pow(length(fract(q) - .25 - .5 * vec2(hash(cell), hash(cell + 5.))) * 17., 2.));
  return c + vec3(.7, .82, 1.) * star * step(.955, r) * (.12 + .6 * hash(cell + 3.)) * smoothstep(.12, .5, h);
}
void main() {
  vec2 v = (gl_FragCoord.xy + jitter - size * .5) / size.y;
  vec3 c = sky(v);
  for (int i = 0; i < 7; i++) {
    float n = float(i), near = n / 6.;
    float x = v.x * mix(1.9, .95, near) + n * 5.17 + 2.;
    float base = mix(-.1, -.56, pow(near, 1.15)), tall = mix(.2, .36, near);
    float top = base + tall * (ridge(x, n * 3.1 + 1.) - .12) + .07 * near * smoothstep(.1, .9, abs(v.x));
    float below = top - v.y;
    float glow = exp(-pow((v.x - .34) * 1.5, 2.));
    vec3 haze = mix(vec3(.034, .085, .175), vec3(.006, .014, .031), pow(near, .75));
    haze += vec3(.1, .062, .045) * glow * (1. - near) * (1. - near);
    vec3 rock = mix(haze * .74, vec3(.0025, .0055, .012), .3 + .7 * near);
    // Snow on the slopes that face the last light.
    float slope = ridge(x + .012, n * 3.1 + 1.) - ridge(x - .012, n * 3.1 + 1.);
    float grain = fbm(vec2(x * 9. + below * 14., below * 20. + n));
    float snow = smoothstep(.44, .66, grain - slope * .9) * exp(-below * 11.);
    rock += mix(vec3(.05, .1, .19), vec3(.17, .125, .12), glow * .6) * snow * (1. - near * .8) * .62;
    // Fog gathers at the foot of each range.
    float fog = smoothstep(.0, mix(.17, .34, near), below + .13 * (fbm(vec2(v.x * 2.6 + n, v.y * 6.)) - .5));
    vec3 lit = mix(vec3(.05, .12, .235), vec3(.012, .03, .062), near) + vec3(.15, .085, .05) * glow * (1. - near);
    rock = mix(rock, lit, fog * mix(.85, .55, near));
    c = mix(c, rock, smoothstep(-.0004, .0004, below));
  }
  c *= 1. - .34 * dot(v * vec2(.62, .9), v * vec2(.62, .9));
  c *= 1.5; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  // A little grain keeps the dark gradients from banding.
  color = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + jitter * 91.) - .5) / 90., 1);
}`

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--ignore-gpu-blocklist'].concat(process.platform === 'win32' ? '--use-angle=d3d11' : []),
})
const page = await browser.newPage()
page.on('pageerror', (error) => console.error(error.message))
const data = await page.evaluate(async (fragment) => {
  const [width, height, samples] = [2560, 1440, 6]
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true })
  const program = gl.createProgram()
  for (const [type, source] of [
    [
      gl.VERTEX_SHADER,
      '#version 300 es\nin vec2 at; void main() { gl_Position = vec4(at, 0, 1); }',
    ],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const at = gl.getAttribLocation(program, 'at')
  gl.enableVertexAttribArray(at)
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
  gl.uniform2f(gl.getUniformLocation(program, 'size'), width, height)
  gl.enable(gl.SCISSOR_TEST)
  const sum = Object.assign(document.createElement('canvas'), { width, height })
  const context = sum.getContext('2d')
  for (let n = 0; n < samples; n++) {
    const jitter = [((n * 0.618) % 1) - 0.5, (n + 0.5) / samples - 0.5]
    gl.uniform2f(gl.getUniformLocation(program, 'jitter'), ...jitter)
    // Small tiles keep the computer responsive.
    for (let y = 0; y < height; y += 180) {
      for (let x = 0; x < width; x += 320) {
        gl.scissor(x, y, 320, 180)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
      await new Promise((resolve) => setTimeout(resolve))
    }
    context.globalAlpha = 1 / (n + 1)
    context.drawImage(canvas, 0, 0)
  }
  return sum.toDataURL('image/webp', 0.9)
}, fragment)
await writeFile('public/projects/wallpaper.webp', Buffer.from(data.split(',')[1], 'base64'))
await browser.close()
