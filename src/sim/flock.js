// Perilaku kawanan ayam. Skor gerak dashboard dihitung dari sini, jadi menebar pakan benar-benar menaikkan angkanya.
import { live } from './sim.js'

export const COOP = { x: 5.4, z: 3.4 }
export const OBSTACLES = [
  { id: 'pakan', x: -2.5, z: 1.0, r: 0.78 },
  { id: 'minum', x: 2.7, z: 1.3, r: 0.62 },
  { id: 'tangga', x: -4.4, z: -2.7, r: 1.0 },
]
const HUDDLE = { x: 0.4, z: -0.9 }
const HENS = 15, CHICKS = 7
export const feed = [] // { x, z, born, bits: [[dx, dz]...] }
const rnd = (a, b) => a + Math.random() * (b - a)
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

const make = (i, chick) => ({
  chick, i,
  x: rnd(-4.6, 4.6), z: rnd(-2.6, 2.8), ry: rnd(-3, 3), size: chick ? rnd(0.82, 1) : rnd(0.92, 1.08),
  tx: 0, tz: 0, mode: 'idle', t: rnd(0, 2), speed: 0, phase: rnd(0, 6), peck: 0, wing: 0, crouch: 0, hop: 0, vy: 0,
  legs: 0, seed: Math.random(), mom: i % 4,
})
export const birds = [...Array(HENS)].map((_, i) => make(i, false)).concat([...Array(CHICKS)].map((_, i) => make(HENS + i, true)))

const inside = (b) => {
  b.x = Math.max(-COOP.x, Math.min(COOP.x, b.x))
  b.z = Math.max(-COOP.z, Math.min(COOP.z, b.z))
}
function go(b, x, z, mode = 'walk') { b.tx = x; b.tz = z; b.mode = mode; b.t = 7 }

function decide(b, c) {
  if (b.chick && Math.random() < 0.7) {
    const m = birds[b.mom]
    if (Math.hypot(m.x - b.x, m.z - b.z) > 1.1) return go(b, m.x + rnd(-0.6, 0.6), m.z + rnd(-0.6, 0.6))
  }
  if (c.cold > 0.4) {
    const a = b.seed * 6.28, r = 0.35 + (b.i / birds.length) * 1.55
    const x = HUDDLE.x + Math.cos(a) * r * 1.25, z = HUDDLE.z + Math.sin(a) * r
    if (Math.hypot(x - b.x, z - b.z) > 0.5) return go(b, x, z)
    b.mode = Math.random() < c.drive ? 'peck' : 'sit'; b.t = rnd(3, 7)
    return
  }
  const r = Math.random()
  if (r < 0.62 * c.drive) {
    const near = Math.random() < 0.3 ? OBSTACLES[Math.random() < 0.6 ? 0 : 1] : null
    const a = rnd(0, 6.28)
    if (near) go(b, near.x + Math.cos(a) * (near.r + 0.35), near.z + Math.sin(a) * (near.r + 0.35))
    else go(b, rnd(-4.9, 4.9), rnd(-2.9, 3))
  } else if (r < 0.95 * c.drive) { b.mode = 'peck'; b.t = rnd(1.2, 3.2) }
  else { b.mode = c.drive < 0.7 && Math.random() < 0.75 ? 'sit' : 'idle'; b.t = rnd(1.5, 4.5) }
}

export function scatterFeed(x, z) {
  x = Math.max(-4.9, Math.min(4.9, x)); z = Math.max(-2.9, Math.min(2.9, z))
  if (feed.length > 5) feed.shift()
  feed.push({ x, z, age: 0, bits: [...Array(16)].map(() => { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * 0.75; return [Math.cos(a) * r, Math.sin(a) * r, rnd(0, 0.18)] }) })
}
export function startle(b) {
  const a = rnd(0, 6.28)
  b.vy = 3.6; b.hop = Math.max(b.hop, 0.01)
  go(b, b.x + Math.cos(a) * 3, b.z + Math.sin(a) * 3, 'run'); b.t = 1.6
}
export function nearestBird(x, z, max = 0.75) {
  let best = null
  for (const b of birds) { const d = Math.hypot(b.x - x, b.z - z); if (d < max) { max = d; best = b } }
  return best
}

export function comfort() {
  const e = live.env
  const heat = smooth(29.8, 33.2, e.temperature_c), cold = smooth(25.8, 23.6, e.temperature_c), gas = smooth(380, 680, e.gas_index)
  return { heat, cold, gas, drive: Math.max(0.02, 1 - 0.8 * heat - 0.8 * cold - 0.97 * gas) }
}

let ema = 34
export function stepFlock(dt) {
  const c = comfort()
  for (let i = feed.length - 1; i >= 0; i--) { feed[i].age += dt; if (feed[i].age > 9) feed.splice(i, 1) }
  let moving = 0
  for (const b of birds) {
    b.t -= dt
    // Pakan: ayam yang masih sehat berlari ke sana, yang lesu diam saja.
    if (feed.length && b.mode !== 'run') {
      const f = feed[(b.i + feed.length) % feed.length]
      const d = Math.hypot(f.x - b.x, f.z - b.z)
      if (d < 5.5 && b.seed < c.drive * 1.6 && c.gas < 0.6) {
        if (d > 0.85) { const a = b.seed * 6.28; b.tx = f.x + Math.cos(a) * 0.55; b.tz = f.z + Math.sin(a) * 0.55; b.mode = 'eager'; b.t = 1 }
        else if (b.mode !== 'peck') { b.mode = 'peck'; b.t = 1.6 }
      }
    }
    const going = b.mode === 'walk' || b.mode === 'run' || b.mode === 'eager'
    let want = 0
    if (going) {
      const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz)
      if (d < 0.18) { b.mode = 'idle'; b.t = rnd(0.2, 1.2) }
      else {
        const turn = wrap(Math.atan2(dx, dz) - b.ry)
        b.ry += turn * Math.min(1, dt * 6)
        want = (b.mode === 'run' ? 2.7 : b.mode === 'eager' ? 2.1 : 0.75 + b.seed * 0.35) * (1 - Math.min(0.75, Math.abs(turn) * 0.5))
      }
    }
    if (b.t <= 0) decide(b, c)
    b.speed += (want - b.speed) * Math.min(1, dt * 7)
    b.x += Math.sin(b.ry) * b.speed * dt
    b.z += Math.cos(b.ry) * b.speed * dt
    for (const o of OBSTACLES) {
      const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 0.01, min = o.r + (b.chick ? 0.12 : 0.24)
      if (d < min) { b.x += (dx / d) * (min - d); b.z += (dz / d) * (min - d) }
    }
    for (const o of birds) {
      if (o.i <= b.i) continue
      const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 0.01, min = (b.chick ? 0.2 : 0.38) + (o.chick ? 0.2 : 0.38)
      if (d < min) { const p = ((min - d) / d) * 0.5 * Math.min(1, dt * 8); b.x += dx * p; b.z += dz * p; o.x -= dx * p; o.z -= dz * p }
    }
    inside(b)
    b.phase += dt * (4 + b.speed * 9)
    b.legs = Math.sin(b.phase) * Math.min(1, b.speed * 1.1) * 0.75
    const beat = b.mode === 'peck' ? 0.62 + 0.38 * Math.sin(b.phase * 2.1 + b.seed * 9) : 0
    const droop = b.mode === 'sit' ? 0.12 + 0.22 * c.gas : 0
    b.peck += (beat + droop - b.peck) * Math.min(1, dt * 9)
    // Kepanasan: sayap direnggangkan dan napas terengah.
    const pant = c.heat * (1 - c.gas) * (0.5 + 0.1 * Math.sin(b.phase * 3))
    const flap = b.hop > 0 ? 1.1 + 0.7 * Math.sin(b.phase * 8) : 0
    b.wing += (Math.max(pant, flap) - b.wing) * Math.min(1, dt * 14)
    b.crouch += ((b.mode === 'sit' ? 1 : 0) - b.crouch) * Math.min(1, dt * 4)
    if (b.hop > 0) { b.hop += b.vy * dt; b.vy -= 12 * dt; if (b.hop <= 0) b.hop = 0 }
    moving += Math.min(1.5, b.speed / 0.9) + (b.mode === 'peck' ? 0.32 : 0) + (b.hop > 0 ? 0.6 : 0)
  }
  const score = Math.min(100, (moving / birds.length) * 46)
  ema += (score - ema) * (1 - Math.exp(-dt / 2.2))
  live.motion = ema
}
