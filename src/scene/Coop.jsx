import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { live } from '../sim/sim.js'
import { stage, damp, smooth } from './stage.js'

let seedN = 7
const rand = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647 }
const WOOD = ['#9a6b43', '#8d6039', '#a5764c'], BAMBOO = ['#e3c27e', '#d8b46c', '#ecd091', '#cfa960']
const pick = (a) => a[Math.floor(rand() * a.length)]

function paint(g, color) {
  if (g.index) g = g.toNonIndexed()
  g.deleteAttribute('uv')
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}
const box = (w, h, d, x, y, z, color, rx = 0, ry = 0, rz = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), color)
const rod = (r, h, x, y, z, color, rx = 0, rz = 0, r2 = r, seg = 8) => paint(new THREE.CylinderGeometry(r2, r, h, seg).rotateX(rx).rotateZ(rz).translate(x, y, z), color)
const lathe = (pts, x, y, z, color, seg = 28) => paint(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg).translate(x, y, z), color)

export const EAVE = 3.35, RIDGE = 5.1, HX = 6.1, HZ = 4.1

function buildFrame() {
  const g = []
  for (const x of [-HX, 0, HX]) for (const z of [-HZ, HZ]) {
    if (x === 0 && z === HZ) continue
    g.push(box(0.24, EAVE, 0.24, x, EAVE / 2, z, pick(WOOD)))
    g.push(box(0.44, 0.22, 0.44, x, 0.11, z, '#cdd5da')) // umpak
  }
  for (const z of [-HZ]) g.push(box(HX * 2 + 0.5, 0.2, 0.2, 0, EAVE, z, pick(WOOD)))
  for (const x of [-HX, HX]) {
    g.push(box(0.18, 0.2, HZ * 2, x, EAVE, 0, pick(WOOD)))
    if (x) {
      const L = Math.hypot(HZ, RIDGE - EAVE), a = Math.atan2(RIDGE - EAVE, HZ)
      g.push(box(0.14, 0.14, L, x, (RIDGE + EAVE) / 2, HZ / 2, pick(WOOD), a), box(0.14, 0.14, L, x, (RIDGE + EAVE) / 2, -HZ / 2, pick(WOOD), -a))
      g.push(box(0.16, RIDGE - EAVE, 0.16, x, (RIDGE + EAVE) / 2, 0, pick(WOOD)))
    }
  }
  // dinding bambu: belakang dan kiri penuh, kanan menyisakan lubang kipas, depan pagar rendah
  for (let x = -HX + 0.2; x < HX - 0.1; x += 0.205) g.push(rod(0.095, 2.35 + rand() * 0.14, x, 1.2, -HZ, pick(BAMBOO)))
  for (let z = -HZ + 0.2; z < HZ - 0.1; z += 0.205) {
    g.push(rod(0.095, 1.5 + rand() * 0.12, -HX, 0.78, z, pick(BAMBOO)))
    if (Math.abs(z) > 0.95) g.push(rod(0.095, 2.35 + rand() * 0.14, HX, 1.2, z, pick(BAMBOO)))
    else g.push(rod(0.095, 0.95, HX, 0.5, z, pick(BAMBOO)))
  }
  for (const y of [0.55, 2.0]) g.push(rod(0.06, HX * 2, 0, y, -HZ + 0.13, '#b98f4d', 0, Math.PI / 2))
  g.push(rod(0.06, HZ * 2, -HX + 0.13, 1.2, 0, '#b98f4d', Math.PI / 2))
  for (const y of [0.3, 0.72]) {
    g.push(rod(0.06, 7.6, -HX / 2 + 0.7, y, HZ, pick(BAMBOO), 0, Math.PI / 2))
    g.push(rod(0.06, 2.6, HX - 1.3, y, HZ, pick(BAMBOO), 0, Math.PI / 2))
  }
  for (let x = -5.2; x <= 5.8; x += 1.3) if (x < 1.6 || x > 3.3) g.push(rod(0.07, 0.95, x, 0.47, HZ, pick(BAMBOO)))
  // tangga tenggeran
  for (let i = 0; i < 3; i++) g.push(rod(0.055, 2.1, -4.4, 0.45 + i * 0.42, -2.3 - i * 0.42, pick(BAMBOO), 0, Math.PI / 2))
  for (const x of [-5.3, -3.5]) g.push(rod(0.055, 1.95, x, 0.82, -2.75, pick(WOOD), -0.8))
  // tempat pakan gantung (merah) dan tempat minum
  g.push(lathe([[0, 0.12], [0.62, 0.12], [0.68, 0.26], [0.62, 0.26], [0.56, 0.18], [0.3, 0.2]], -2.5, 0, 1, '#d9372b'))
  g.push(lathe([[0.3, 0.2], [0.34, 0.75], [0.3, 0.95], [0.1, 1.08], [0, 1.08]], -2.5, 0, 1, '#ef5a45'))
  g.push(rod(0.012, 2.3, -2.5, 2.2, 1, '#7c8a96'))
  g.push(lathe([[0, 0.03], [0.5, 0.03], [0.54, 0.16], [0.48, 0.16], [0.44, 0.08], [0.28, 0.1]], 2.7, 0, 1.3, '#0091e0'))
  g.push(lathe([[0.3, 0.1], [0.33, 0.5], [0.24, 0.72], [0.07, 0.8], [0, 0.8]], 2.7, 0, 1.3, '#f4fafd'))
  // meja hub di luar kandang
  g.push(box(1.9, 0.09, 1.1, -8.7, 1.2, 3.1, '#b7824f'))
  for (const x of [-9.5, -7.9]) for (const z of [2.68, 3.52]) g.push(box(0.1, 1.2, 0.1, x, 0.6, z, '#8d6039'))
  // tumpukan karung pakan
  for (const [x, y, z, r] of [[-8.9, 0.28, -2.4, 0.2], [-8.3, 0.28, -1.8, -0.3], [-8.6, 0.72, -2.1, 0.05]]) {
    g.push(paint(new RoundedBoxGeometry(1.15, 0.46, 0.75, 3, 0.2).rotateY(r).translate(x, y, z), '#f3ead8'))
    g.push(paint(new RoundedBoxGeometry(0.42, 0.47, 0.765, 2, 0.1).rotateY(r).translate(x, y, z), '#00a3ff'))
  }
  return mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)))
}

function buildPlants() {
  const g = []
  const leaf = (len, w, x, y, z, yaw, lift, color) => {
    const p = new THREE.PlaneGeometry(w, len, 4, 10).translate(0, len / 2, 0), a = p.attributes.position
    for (let i = 0; i < a.count; i++) {
      const v = a.getY(i) / len, s = Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.06))
      const px = a.getX(i) * Math.pow(s, 0.55), out = v * len
      a.setXYZ(i, px, Math.sin(lift) * out - v * v * len * 0.62, Math.cos(lift) * out * 0.9 - Math.abs(px) * 0.12)
    }
    p.computeVertexNormals()
    g.push(paint(p.rotateY(yaw).translate(x, y, z), color))
  }
  const greens = ['#4fa65b', '#5fb765', '#429655', '#78c46d']
  for (const [x, z, h, n] of [[-9.6, -4.6, 2.9, 8], [-8.0, -5.4, 2.2, 7], [8.6, -4.9, 2.6, 8], [9.6, 3.6, 1.7, 7]]) {
    g.push(rod(0.17, h, x, h / 2, z, '#8fbf62', 0, 0, 0.11))
    for (let i = 0; i < n; i++) leaf(1.7 + rand() * 0.6, 0.62, x, h - 0.05, z, (i / n) * 6.28 + rand() * 0.5, 0.75 + rand() * 0.5, pick(greens))
  }
  for (let i = 0; i < 150; i++) {
    const a = rand() * 6.28, x = Math.cos(a) * (7.4 + rand() * 3.2) - 0.2, z = Math.sin(a) * (5.2 + rand() * 1.6)
    if (Math.abs(x) < 6.6 && Math.abs(z) < 4.7) continue
    if (x < -7.4 && x > -10 && z > 2 && z < 4.6) continue
    for (let k = 0; k < 3; k++) g.push(paint(new THREE.ConeGeometry(0.035, 0.2 + rand() * 0.18, 4).rotateZ((rand() - 0.5) * 0.7).translate(x + k * 0.07 - 0.07, 0.12, z + (rand() - 0.5) * 0.1), pick(greens)))
  }
  return mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)))
}

function litterTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 700
  const x = c.getContext('2d')
  x.fillStyle = '#e6c98f'; x.fillRect(0, 0, 1024, 700)
  const tones = ['#d5b272', '#f3dfb1', '#c79f5d', '#eed49d', '#b98f50', '#fbecc8']
  for (let i = 0; i < 9000; i++) {
    x.strokeStyle = pick(tones); x.lineWidth = 1 + rand() * 1.6; x.globalAlpha = 0.35 + rand() * 0.5
    const a = rand() * 6.28, l = 3 + rand() * 9, px = rand() * 1024, py = rand() * 700
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
function signTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160
  const x = c.getContext('2d')
  x.fillStyle = '#0b2448'; x.fillRect(0, 0, 512, 160)
  x.fillStyle = '#fff'; x.font = "84px 'Bagel Fat One', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillText('Kandang A1', 256, 86)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

function roofGeometry() {
  const w = HX * 2 + 1.3, l = Math.hypot(HZ + 0.75, (RIDGE - EAVE) * ((HZ + 0.75) / HZ))
  const g = new THREE.PlaneGeometry(w, l, 220, 1), p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 15) * 0.05)
  g.computeVertexNormals()
  return g.translate(0, -l / 2, 0)
}

export default function Coop() {
  const frame = useMemo(buildFrame, []), plants = useMemo(buildPlants, []), roof = useMemo(roofGeometry, [])
  const litter = useMemo(litterTexture, []), sign = useMemo(signTexture, [])
  const ground = useMemo(() => new RoundedBoxGeometry(24, 1.1, 15.6, 6, 0.5), [])
  const roofRef = useRef(), world = useRef(), blades = useRef(), lamp = useRef(), bulb = useRef(), wind = useRef()
  const spin = useRef(0), open = useRef(0), breeze = useRef(0)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), age = stage.loaded ? (performance.now() - stage.born) / 1000 : 0
    // Pembukaan: pulau naik, lalu atap turun ke tempatnya.
    const rise = 1 - Math.pow(1 - Math.min(1, age / 1.3), 4)
    world.current.position.y = -0.55 - (1 - rise) * 7
    const land = 1 - Math.pow(1 - Math.max(0, Math.min(1, (age - 0.95) / 0.9)), 3)
    open.current = damp(open.current, stage.roof ?? 0, 3.2, dt)
    const up = open.current + (1 - land) * 0.9
    roofRef.current.position.y = up * up * 11
    roofRef.current.rotation.set(up * -0.22, 0, up * 0.12)
    roofRef.current.visible = up < 0.97

    spin.current = damp(spin.current, live.fan ? 17 : 0, live.fan ? 1.6 : 0.9, dt)
    blades.current.rotation.x += spin.current * dt
    breeze.current = damp(breeze.current, live.fan ? 1 : 0, 1.6, dt)
    const t = performance.now() / 1000
    for (let i = 0; i < 18; i++) {
      const u = (t * (0.26 + (i % 5) * 0.035) + i * 0.137) % 1, z0 = ((i * 0.618) % 1) * 6 - 3, y0 = 0.7 + ((i * 0.377) % 1) * 1.7
      const k = u * u
      dummy.position.set(-4.6 + u * 11.6, y0 + (1.9 - y0) * k, z0 * (1 - k * 0.88))
      dummy.scale.set(0.5 + u * 0.9, 1, 1).multiplyScalar(Math.sin(u * Math.PI) * breeze.current + 0.0001)
      dummy.updateMatrix()
      wind.current.setMatrixAt(i, dummy.matrix)
    }
    wind.current.instanceMatrix.needsUpdate = true
    wind.current.visible = breeze.current > 0.02
    const glow = 0.12 + stage.dark
    lamp.current.intensity = glow * 26
    bulb.current.color.setRGB(1, 0.82 + 0.1 * stage.dark, 0.5 + 0.1 * stage.dark).multiplyScalar(0.75 + stage.dark * 0.5)
  })

  const slope = Math.atan2(RIDGE - EAVE, HZ)
  return (
    <group ref={world}>
      <mesh geometry={ground} receiveShadow><meshStandardMaterial color="#a8d99b" roughness={1} /></mesh>
      <group position={[0, 0.55, 0]}>
        <mesh rotation-x={-Math.PI / 2} position-y={0.02} receiveShadow><planeGeometry args={[HX * 2, HZ * 2]} /><meshStandardMaterial map={litter} roughness={1} /></mesh>
        <mesh geometry={frame} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.85} /></mesh>
        <mesh geometry={plants} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.9} side={THREE.DoubleSide} /></mesh>
        <group ref={roofRef}>
          {[1, -1].map((s) => (
            <mesh key={s} geometry={roof} position={[0, RIDGE + 0.16, 0]} rotation={[-Math.PI / 2 + slope, s > 0 ? 0 : Math.PI, 0, 'YXZ']} castShadow receiveShadow>
              <meshStandardMaterial color="#1599e6" roughness={0.55} metalness={0.08} side={THREE.DoubleSide} />
            </mesh>
          ))}
          <mesh position={[0, RIDGE + 0.2, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.15, 0.15, HX * 2 + 1.4, 12]} /><meshStandardMaterial color="#0b2448" roughness={0.6} /></mesh>
        </group>

        {/* papan nama */}
        <mesh position={[-3.2, 0.62, HZ + 0.12]} rotation-z={-0.025} castShadow><boxGeometry args={[2.3, 0.72, 0.07]} /><meshStandardMaterial color="#0b2448" /></mesh>
        <mesh position={[-3.2, 0.62, HZ + 0.158]} rotation-z={-0.025}><planeGeometry args={[2.2, 0.66]} /><meshStandardMaterial map={sign} /></mesh>

        {/* kipas exhaust */}
        <group position={[HX, 1.95, 0]}>
          {[[0, 0.92, 1.96], [0, -0.92, 1.96]].map(([x, y, w]) => <mesh key={y} position={[x, y, 0]} castShadow><boxGeometry args={[0.42, 0.13, w]} /><meshStandardMaterial color="#f7fbfd" /></mesh>)}
          {[-0.92, 0.92].map((z) => <mesh key={z} position={[0, 0, z]} castShadow><boxGeometry args={[0.42, 1.9, 0.13]} /><meshStandardMaterial color="#f7fbfd" /></mesh>)}
          <mesh rotation-y={Math.PI / 2}><torusGeometry args={[0.83, 0.06, 10, 48]} /><meshStandardMaterial color="#0b2448" /></mesh>
          <group ref={blades}>
            {[0, 1, 2, 3, 4].map((i) => (
              <group key={i} rotation-x={(i / 5) * Math.PI * 2}>
                <mesh position={[0, 0.42, 0]} rotation-y={0.5} castShadow scale={[0.09, 1, 0.55]}><sphereGeometry args={[0.36, 14, 10]} /><meshStandardMaterial color="#00a3ff" roughness={0.45} /></mesh>
              </group>
            ))}
            <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.15, 0.15, 0.26, 20]} /><meshStandardMaterial color="#0b2448" /></mesh>
          </group>
        </group>
        <instancedMesh ref={wind} args={[undefined, undefined, 18]} frustumCulled={false}>
          <boxGeometry args={[1, 0.018, 0.018]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.75} />
        </instancedMesh>

        {/* lampu */}
        <mesh position={[1.7, 3.06, 0.9]}><cylinderGeometry args={[0.012, 0.012, 0.6, 6]} /><meshStandardMaterial color="#0b2448" /></mesh>
        <mesh position={[1.7, 2.72, 0.9]} castShadow><coneGeometry args={[0.36, 0.3, 28, 1, true]} /><meshStandardMaterial color="#0b2448" side={THREE.DoubleSide} /></mesh>
        <mesh position={[1.7, 2.6, 0.9]}><sphereGeometry args={[0.12, 18, 14]} /><meshBasicMaterial ref={bulb} toneMapped={false} /></mesh>
        <pointLight ref={lamp} position={[1.7, 2.45, 0.9]} color="#ffb765" distance={11} decay={1.7} />
      </group>
    </group>
  )
}
