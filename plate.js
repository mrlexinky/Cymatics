import * as T from './vendor/three.module.min.js'
const stage = document.querySelector('#stage')
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
stage.append(renderer.domElement)
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20)
const disc = new T.Group()
scene.add(disc)
const mobile = matchMedia('(pointer:coarse)').matches
const defaultTilt = innerHeight > 1.45 * innerWidth ? 0.84 : 0.57
let tilt = defaultTilt,
  yaw = 0,
  zoom = 1,
  scale = 1
const uniforms = {
  L: { value: new T.Vector3() },
  R: { value: new T.Vector3() },
  size: { value: 1 },
}
uniforms.pulse = { value: 0 }
export function light(l, r) {
  for (const [key, c] of [
    ['L', l],
    ['R', r],
  ])
    uniforms[key].value.fromArray(c).divideScalar(255)
}
export function resize() {
  const w = innerWidth,
    h = innerHeight
  const bottom =
    document.querySelector('footer').getBoundingClientRect().top || h
  const cy = bottom === h ? h * 0.53 : Math.min(bottom * 0.62, h * 0.53)
  const radius =
    Math.min(
      w * (w < 740 ? 0.46 : 0.328),
      (bottom - cy - 12) / (0.105 + Math.sin(defaultTilt)),
    ) * zoom
  scale = radius / 1.045
  camera.left = -w / 2 / scale
  camera.right = -camera.left
  camera.top = cy / scale
  camera.bottom = (cy - h) / scale
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 2200 / w))
  renderer.setSize(w, h)
  uniforms.size.value = scale * renderer.getPixelRatio()
}
addEventListener('resize', resize)
export function reset() {
  tilt = defaultTilt
  yaw = 0
  zoom = 1
  resize()
}
stage.ondblclick = reset
const touches = new Map()
stage.onpointerdown = (e) => {
  stage.setPointerCapture(e.pointerId)
  touches.set(e.pointerId, e)
}
stage.onlostpointercapture = (e) => touches.delete(e.pointerId)
function magnify(n) {
  zoom = T.MathUtils.clamp(zoom * n, 0.65, 2.6)
  resize()
}
stage.onwheel = (e) => magnify(Math.exp(-e.deltaY * 0.001))
stage.onpointermove = (e) => {
  const last = touches.get(e.pointerId)
  if (!last) return
  touches.set(e.pointerId, e)
  if (touches.size === 2) {
    const other = [...touches.values()].find((p) => p !== e)
    const dist = (p) =>
      Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY)
    magnify((dist(e) + 1) / (dist(last) + 1))
  } else {
    yaw += (e.clientX - last.clientX) * 0.007
    tilt = T.MathUtils.clamp(
      tilt + (e.clientY - last.clientY) * 0.005,
      0.16,
      1.565,
    )
  }
}
function material(fragmentShader, extra = {}) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: `
 varying vec3 p,n;
 void main(){
 p=(modelMatrix*vec4(position,1.)).xyz;
 n=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
    fragmentShader:
      `varying vec3 p,n;
 uniform vec3 L,R;
 uniform float pulse;
 float noise2(vec2 a){return fract(52.982*fract(dot(a,vec2(.06711056,.00583715))));}
 void main(){` +
      fragmentShader +
      '}',
    ...extra,
  })
}
const metal = material(`
 float r=length(p.xz);
 float a=atan(p.z,p.x);
 float grain=noise2(gl_FragCoord.xy)-.5;
 vec3 tint=mix(L,R,smoothstep(-.8,.8,p.x));
 float gleam=pow(abs(cos(a+.36)),16.)+.65*pow(abs(sin(a-.55)),32.)+.3*pow(abs(sin(a+.42)),55.);
 vec3 c;
 if(r<1. && p.y>-.001){
 float brush=sin(r*2000.)*.006+grain*.055;
 c=vec3(.068,.061,.082)+tint*(.045+.13*r*r*gleam+.052*r)+brush;
 c*=1.-.68*smoothstep(.975,1.,r);
 }else{
 float y=p.y;
 float b=.08+.07*cos(260.*y);
 if(y<-.04)b=.035;
 if(y<-.065)b=.14;
 if(y<-.07)b=.045;
 if(y<-.085)b=.02;
 if(y>-.008)b=.32;
 if(y>.002)b=.65;
 if(y>.009)b=.28;
 if(y>.012)b=.56;
 if(r<1.009)b=.18;
 float spec=pow(max(0.,dot(normalize(n),normalize(vec3(-.35,.55,.76)))),48.);
 c=(.21+gleam*1.5)*b*(tint+.46)+spec*.65+grain*.032;
 c+=vec3(1.,.72,.45)*(.1+gleam)*(.85*exp(-abs(y+.032)*700.)+.5*exp(-abs(r-1.017)*900.));
 }
 gl_FragColor=vec4(c+L*.105*pulse*pow(r*.95,6.),1.);
`)
const profile = [
  [0, -0.096],
  [0.982, -0.096],
  [1.021, -0.085],
  [1.034, -0.072],
  [1.034, -0.044],
  [1.04, -0.04],
  [1.04, -0.008],
  [1.032, 0.005],
  [1.024, 0.013],
  [1.006, 0.013],
  [1, 0],
  [0, 0],
]
disc.add(
  new T.Mesh(
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      320,
    ),
    metal,
  ),
)
function points(array) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(array, 3))
  const seed = Float32Array.from({ length: array.length / 3 }, () =>
    Math.random(),
  )
  geo.setAttribute('seed', new T.BufferAttribute(seed, 1))
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float seed;uniform float size;varying float s;varying vec3 pos;
 void main(){
 s=seed;vec3 q=position;
 
 pos=(modelMatrix*vec4(q,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 gl_PointSize=max(1.3,size*(.003+.0034*seed));
 }`,
    fragmentShader: `varying float s;varying vec3 pos;uniform vec3 L,R;
 void main(){
 vec2 uv=gl_PointCoord*2.-1.;float d=dot(uv,uv);if(d>1.)discard;
 vec3 light=mix(L,R,smoothstep(-.8,.8,pos.x));
 
 float shine=fract(s*137.);
 vec3 sand=mix(vec3(.56,.43,.32),vec3(1.25,1.15,.94),shine)+.26*light;
 sand*=1.03-.24*d-.19*uv.y-.12*uv.x;
 gl_FragColor=vec4(sand,1.-smoothstep(.52,1.,d));
 }`,
  })
  const obj = new T.Points(geo, mat)
  obj.frustumCulled = false
  return obj
}
// Interfering radial and angular modes sampled on a grid. Grains follow
// the negative gradient of vibration energy, with stronger kicks at antinodes.
const N = mobile ? 56000 : 110000,
  G = 210,
  field = new Float32Array(G * G),
  rad = field.slice(),
  theta = field.slice()
const xyz = new Float32Array(N * 3),
  sand = points(xyz)
disc.add(sand)
for (let i = 0; i < field.length; i++) {
  const x = ((i % G) - 105) / 102,
    z = (Math.floor(i / G) - 105) / 102
  rad[i] = Math.hypot(x, z)
  theta[i] = Math.atan2(z, x)
}
export function scatter() {
  for (let i = 0; i < xyz.length; i += 3) {
    const r = Math.sqrt(Math.random()) * 0.994,
      a = Math.random() * 6.283
    xyz[i] = r * Math.cos(a)
    xyz[i + 2] = r * Math.sin(a)
  }
}
let lastChord = 0,
  lastHz = 0,
  lastDrift = -10
function modes(hz, drift, chord = 0) {
  if (
    lastChord === chord &&
    Math.abs(lastHz - hz) < 1 &&
    Math.abs(lastDrift - drift) < 0.015
  )
    return
  lastChord = chord
  lastHz = hz
  lastDrift = drift
  const root = Math.sqrt(hz)
  const m = Math.round(3 + root * 0.24),
    k = 5.3 + root * 0.56
  for (let i = 0; i < field.length; i++) {
    const r = rad[i],
      a = theta[i] * m
    const f =
      Math.cos(k * r + drift * 0.58) +
      Math.min(1, r * 5) *
        (0.89 * Math.cos(a) +
          0.21 * Math.cos(2 * a) * Math.cos(r * 9 + drift)) +
      0.16 * Math.cos(r * 27 - drift)
    field[i] = chord
      ? f +
        0.47 *
          Math.cos(r * (7 + Math.sqrt(chord) * 0.6)) *
          Math.cos(theta[i] * 5)
      : f
  }
}
function step(count, speed, kick) {
  for (let i = 0; i < count * 3; i += 3) {
    let x = xyz[i],
      z = xyz[i + 2]
    const j = Math.floor(105.5 + 102 * x) + G * Math.floor(105.5 + 102 * z)
    const f = field[j],
      dx = field[j + 1] - field[j - 1],
      dz = field[j + G] - field[j - G]
    const push = (speed * f * 0.011) / (0.32 + dx * dx + dz * dz)
    const jitter = speed * (0.009 + Math.min(1, Math.abs(f)) * 0.043 + kick)
    x += jitter * (Math.random() - 0.5) - dx * push
    z += jitter * (Math.random() - 0.5) - dz * push
    const rr = x * x + z * z
    if (rr > 0.99) {
      const b = 0.991 / Math.sqrt(rr)
      x *= b
      z *= b
    }
    xyz[i] = x
    xyz[i + 2] = z
    xyz[i + 1] =
      0.001 +
      Math.random() * (0.005 + Math.min(1, Math.abs(f)) * 0.018 * speed + kick)
  }
}
scatter()
modes(432, 0)
for (let i = 0; i < 68; i++) step(N, 1, 0)
resize()
let acc = 0
export function draw(dt, hz, drift, energy, amount, orbit, chord, attack) {
  uniforms.pulse.value = attack
  disc.position.y = attack * 0.009
  if (orbit) yaw += dt * 0.065
  disc.rotation.y = yaw
  camera.position.set(0, 5 * Math.sin(tilt), 5 * Math.cos(tilt))
  camera.lookAt(0, 0, 0)
  const count = Math.round((N * amount) / 100)
  sand.geometry.setDrawRange(0, count)
  acc += dt
  if (acc >= 1 / 48 && energy > 0.001) {
    modes(hz, drift, chord)
    step(
      count,
      Math.min(1.8, energy * Math.sqrt(acc * 50)),
      Math.max(0, energy - 1) * 0.012,
    )
    acc = 0
  }
  sand.geometry.attributes.position.needsUpdate = true
  renderer.render(scene, camera)
}
