// Ayam dibentuk dari medan jarak (SDF) lalu dijadikan mesh, supaya badan, ekor, leher, dan kepala menyatu halus.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
const ellipsoid = (x, y, z, cx, cy, cz, rx, ry, rz, tilt = 0) => {
  let dx = x - cx, dy = y - cy, dz = z - cz
  if (tilt) { const c = Math.cos(tilt), s = Math.sin(tilt); [dy, dz] = [dy * c - dz * s, dy * s + dz * c] }
  const k0 = Math.hypot(dx / rx, dy / ry, dz / rz), k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz))
  return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz)
}
const capsule = (x, y, z, a, b, ra, rb) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]
  const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)))
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h)
}

const henField = (x, y, z) => {
  let d = ellipsoid(x, y, z, 0, 0.66, 0.0, 0.35, 0.33, 0.47, -0.12)
  d = smin(d, ellipsoid(x, y, z, 0, 0.72, 0.26, 0.27, 0.27, 0.24), 0.18) // dada
  for (const [ty, tz, tilt, l] of [[1.0, -0.52, 0.62, 0.3], [0.9, -0.6, 0.95, 0.27], [1.08, -0.4, 0.3, 0.24]])
    d = smin(d, ellipsoid(x, y, z, 0, ty, tz, 0.075, l, 0.11, tilt), 0.14) // bulu ekor
  d = smin(d, capsule(x, y, z, [0, 0.82, 0.27], [0, 1.2, 0.36], 0.2, 0.145), 0.16)
  return smin(d, ellipsoid(x, y, z, 0, 1.27, 0.39, 0.165, 0.17, 0.185), 0.07)
}
const chickField = (x, y, z) => {
  let d = ellipsoid(x, y, z, 0, 0.3, -0.02, 0.2, 0.19, 0.235)
  d = smin(d, ellipsoid(x, y, z, 0, 0.36, -0.24, 0.06, 0.07, 0.08), 0.08)
  return smin(d, ellipsoid(x, y, z, 0, 0.53, 0.1, 0.165, 0.16, 0.165), 0.07)
}

/** Surface nets sederhana. */
function polygonise(f, min, max, step) {
  const n = max.map((m, i) => Math.ceil((m - min[i]) / step) + 1)
  const at = (i, j, k) => i + n[0] * (j + n[1] * k)
  const v = new Float32Array(n[0] * n[1] * n[2])
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++)
    v[at(i, j, k)] = f(min[0] + i * step, min[1] + j * step, min[2] + k * step)
  const id = new Int32Array(v.length).fill(-1), pos = [], idx = []
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, sx = 0, sy = 0, sz = 0
    const edge = (a, b) => {
      const va = v[at(i + a[0], j + a[1], k + a[2])], vb = v[at(i + b[0], j + b[1], k + b[2])]
      if (va < 0 === vb < 0) return
      const t = va / (va - vb); c++
      sx += a[0] + (b[0] - a[0]) * t; sy += a[1] + (b[1] - a[1]) * t; sz += a[2] + (b[2] - a[2]) * t
    }
    for (const p of [0, 1]) for (const q of [0, 1]) { edge([0, p, q], [1, p, q]); edge([p, 0, q], [p, 1, q]); edge([p, q, 0], [p, q, 1]) }
    if (!c) continue
    id[at(i, j, k)] = pos.length / 3
    pos.push(min[0] + (i + sx / c) * step, min[1] + (j + sy / c) * step, min[2] + (k + sz / c) * step)
  }
  const quad = (a, b, c, d, flip) => flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d)
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const s = v[at(i, j, k)] < 0
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s)
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s)
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s)
  }
  const g = new THREE.BufferGeometry(), nor = new Float32Array(pos.length), e = 0.004
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]
    const nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e)
    const l = Math.hypot(nx, ny, nz) || 1
    nor.set([nx / l, ny / l, nz / l], i)
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}

const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

/** color, bend(x,y,z) 0..1, leg -1/0/1, wing -1/0/1, tint 0..1 (ikut warna bulu per ayam) */
function part(g, color, { bend = 0, leg = 0, wing = 0, tint = 0, shade } = {}) {
  g = g.index ? g : g
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()])
  g.deleteAttribute('uv')
  const p = g.attributes.position, n = p.count, c = new THREE.Color(color)
  const col = new Float32Array(n * 3), rig = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = shade ? shade(x, y, z) : 1
    col.set([c.r * s, c.g * s, c.b * s], i * 3)
    rig.set([typeof bend === 'function' ? bend(x, y, z) : bend, leg, wing, tint], i * 4)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aRig', new THREE.BufferAttribute(rig, 4))
  return g
}
const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 14) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)).scale(sx, sy, sz).translate(x, y, z)
const stick = (r, len, x, y, z, rx = 0, rz = 0) => new THREE.CylinderGeometry(r, r, len, 7).rotateX(rx).rotateZ(rz).translate(x, y, z)

const RED = '#e23b2e', BEAK = '#f6a821', LEG = '#f0a02a', EYE = '#0b2448'

function leg(side, x, hip, k, color) {
  const o = { leg: side }
  return [
    part(stick(0.026 * k, hip, x, hip / 2 + 0.02, 0), color, o),
    part(stick(0.02 * k, 0.17 * k, x, 0.025, 0.08 * k, Math.PI / 2), color, o),
    part(stick(0.018 * k, 0.15 * k, 0, 0, 0.07 * k, Math.PI / 2).rotateY(0.6).translate(x, 0.025, 0), color, o),
    part(stick(0.018 * k, 0.15 * k, 0, 0, 0.07 * k, Math.PI / 2).rotateY(-0.6).translate(x, 0.025, 0), color, o),
    part(stick(0.016 * k, 0.08 * k, x, 0.025, -0.04 * k, Math.PI / 2), color, o),
  ]
}

export function buildHen() {
  const neck = (x, y, z) => ss(-0.02, 0.24, z) * ss(0.84, 1.1, y)
  const body = polygonise(henField, [-0.5, 0.2, -0.95], [0.5, 1.6, 0.75], 0.047)
  const parts = [part(body, '#ffffff', { bend: neck, tint: 1, shade: (x, y) => 0.86 + 0.14 * ss(0.35, 0.8, y) })]
  for (const s of [-1, 1]) {
    const w = new THREE.SphereGeometry(1, 16, 12)
    const p = w.attributes.position
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, p.getY(i) * (1 - 0.35 * ss(0, -1, z)) + 0.35 * ss(0.1, -1, z)) }
    w.computeVertexNormals()
    parts.push(part(w.scale(0.07, 0.2, 0.34).translate(s * 0.335, 0.72, -0.06), '#ffffff', { wing: s, tint: 1, shade: () => 0.93 }))
    parts.push(part(ball(0.03, s * 0.142, 1.31, 0.475, 0.6, 1, 1, 10), EYE, { bend: 1 }))
    parts.push(part(ball(0.05, s * 0.05, 1.135, 0.545, 0.7, 1.3, 0.7, 10), RED, { bend: 1 }))
    parts.push(...leg(s, s * 0.14, 0.4, 1, LEG))
  }
  for (const [y, z, r] of [[1.44, 0.49, 0.062], [1.475, 0.4, 0.078], [1.45, 0.3, 0.068], [1.39, 0.225, 0.05]]) parts.push(part(ball(r, 0, y, z, 0.55, 1.15, 0.9, 12), RED, { bend: 1 }))
  parts.push(part(new THREE.ConeGeometry(0.062, 0.17, 10).rotateX(Math.PI / 2 + 0.12).translate(0, 1.24, 0.625), BEAK, { bend: 1 }))
  return mergeGeometries(parts)
}

export function buildChick() {
  const parts = [part(polygonise(chickField, [-0.3, 0.04, -0.4], [0.3, 0.78, 0.36], 0.032), '#ffd047', { bend: (x, y, z) => ss(0.36, 0.5, y) * ss(-0.12, 0.05, z) })]
  for (const s of [-1, 1]) {
    parts.push(part(ball(1, 0, 0, 0, 0.035, 0.085, 0.125, 12).translate(s * 0.195, 0.31, -0.02), '#f7bd33', { wing: s }))
    parts.push(part(ball(0.022, s * 0.125, 0.56, 0.205, 0.7, 1, 1, 8), EYE, { bend: 1 }))
    parts.push(...leg(s, s * 0.08, 0.15, 0.62, LEG))
  }
  parts.push(part(new THREE.ConeGeometry(0.036, 0.09, 8).rotateX(Math.PI / 2 + 0.1).translate(0, 0.52, 0.295), '#ef8d1f', { bend: 1 }))
  return mergeGeometries(parts)
}

/** Deformasi di vertex shader: kepala mematuk, kaki melangkah, sayap membuka, badan merunduk. */
const deform = (chick) => /* glsl */ `
  attribute vec4 aRig; attribute vec4 iAnim; attribute vec3 iTint;
  void rx(inout vec2 yz, float a){ float c = cos(a), s = sin(a); yz = vec2(yz.x * c - yz.y * s, yz.x * s + yz.y * c); }
  void henDeform(inout vec3 p, inout vec3 n){
    const vec2 HIP = vec2(${chick ? '.16, 0.' : '.42, 0.'}); const vec2 NECK = vec2(${chick ? '.4, .04' : '.84, .24'}); const vec2 WING = vec2(${chick ? '.17, .38' : '.29, .88'});
    if (aRig.y != 0.) {
      p.yz -= HIP; rx(p.yz, iAnim.y * aRig.y); rx(n.yz, iAnim.y * aRig.y); p.yz += HIP; p.y *= 1. - .82 * iAnim.w;
    } else {
      if (aRig.z != 0.) {
        float a = iAnim.z * aRig.z; vec2 h = vec2(WING.x * aRig.z, WING.y);
        p.xy -= h; rx(p.xy, a); rx(n.xy, a); p.xy += h;
      }
      float b = iAnim.x * ${chick ? '1.5' : '1.75'} * aRig.x;
      p.yz -= NECK; rx(p.yz, b); rx(n.yz, b); p.yz += NECK;
      float t = iAnim.x * ${chick ? '.35' : '.5'} * (1. - iAnim.w);
      p.yz -= HIP; rx(p.yz, t); rx(n.yz, t); p.yz += HIP;
      p.y -= iAnim.w * ${chick ? '.1' : '.3'};
    }
  }`

export function henMaterials(chick) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + deform(chick))
      .replace('#include <beginnormal_vertex>', 'vec3 hp = position; vec3 objectNormal = normal; henDeform(hp, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = hp;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= mix(vec3(1.), iTint, aRig.w);')
    // Pinggiran biru tipis mengikuti garis logo.
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
      'float rim = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.); outgoingLight += vec3(.0, .22, .42) * rim * .35;\n#include <opaque_fragment>')
  }
  mat.customProgramCacheKey = () => (chick ? 'chick' : 'hen')
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  depth.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + deform(chick))
      .replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 hn = vec3(0., 1., 0.); henDeform(transformed, hn);')
  }
  depth.customProgramCacheKey = () => (chick ? 'chick-d' : 'hen-d')
  return { mat, depth }
}
