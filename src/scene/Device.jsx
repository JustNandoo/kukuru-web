import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { getSim, live, LABELS, useSim } from '../sim/sim.js'
import { stage, damp, DEVICE, LAPTOP } from './stage.js'

/** Tampilan OLED 128x64 mengikuti drawOled() pada firmware esp32_kukuru_node. */
function drawOled(x, r, fan, buzzer, applied) {
  x.fillStyle = '#04101f'; x.fillRect(0, 0, 512, 256)
  x.fillStyle = '#bfeaff'; x.textBaseline = 'top'
  const mono = (px, w = 600) => { x.font = `${w} ${px}px ui-monospace, Menlo, monospace` }
  mono(29); x.textAlign = 'left'; x.fillText('KUKURU AIoT', 14, 10)
  x.textAlign = 'right'; x.fillText(`GAS:${Math.round(r.gas_index)}`, 498, 10)
  x.fillRect(12, 48, 488, 3)
  x.textAlign = 'left'; x.fillText(`T:${r.temperature_c.toFixed(1)}C H:${Math.round(r.humidity_pct)}%`, 14, 62)
  mono(applied.length > 9 ? 64 : 76, 800); x.fillText(applied, 14, 110)
  mono(29); x.fillText(`FAN:${fan ? 'ON' : 'OFF'} BZR:${buzzer ? 'ON' : 'OFF'}`, 14, 216)
}

const TILT = Math.PI / 4
const ARC = [0.34, 0.56, 0.78]

export default function Device() {
  const logo = useLoader(THREE.TextureLoader, './img/logo.webp')
  logo.colorSpace = THREE.SRGBColorSpace; logo.anisotropy = 8
  const sim = useSim()
  const body = useMemo(() => new RoundedBoxGeometry(1.7, 0.66, 0.58, 6, 0.09), [])
  const face = useMemo(() => new RoundedBoxGeometry(1.62, 0.6, 0.1, 5, 0.05), [])
  const oled = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return { ctx: c.getContext('2d'), t }
  }, [])
  const screen = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 800
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    const x = c.getContext('2d')
    x.fillStyle = '#e9f2f9'; x.fillRect(0, 0, 1280, 800)
    const img = logo.image; x.drawImage(img, 640 - 190, 400 - 105, 380, 210)
    return t
  }, [logo])
  useEffect(() => {
    if (!sim.reading) return
    drawOled(oled.ctx, sim.reading.sensors, sim.reading.fan, sim.reading.buzzer, LABELS[sim.applied].oled)
    oled.t.needsUpdate = true
  }, [sim.reading, sim.applied, oled])

  const cone = useRef(), coneLines = useRef(), arcs = useRef([]), packets = useRef([]), group = useRef()
  // Bidang pandang kamera sampai lantai.
  const { fill, lines } = useMemo(() => {
    const o = new THREE.Vector3(-0.56, 2.74, -2.62)
    const c = [[-2.1, 0.06, -2.3], [1.3, 0.06, -2.3], [4.7, 0.06, 3.3], [-5.3, 0.06, 3.3]].map((p) => new THREE.Vector3(...p))
    const tri = []; for (let i = 0; i < 4; i++) tri.push(o, c[i], c[(i + 1) % 4])
    const seg = []; for (let i = 0; i < 4; i++) seg.push(o, c[i], c[i], c[(i + 1) % 4])
    return { fill: new THREE.BufferGeometry().setFromPoints(tri), lines: new THREE.BufferGeometry().setFromPoints(seg) }
  }, [])
  const path = useMemo(() => new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.5, 3.35, -2.9), new THREE.Vector3(-5.5, 6.4, 1), new THREE.Vector3(LAPTOP.x, LAPTOP.y + 0.3, LAPTOP.z)), [])
  const trail = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints(path.getPoints(60))
    const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: '#0089dc', dashSize: 0.16, gapSize: 0.14, transparent: true }))
    l.computeLineDistances()
    return l
  }, [path])

  useFrame((_, dt) => {
    const now = performance.now()
    cone.current.material.opacity = damp(cone.current.material.opacity, stage.cone * 0.13, 4, dt)
    coneLines.current.material.opacity = damp(coneLines.current.material.opacity, stage.cone * 0.8, 4, dt)
    trail.material.opacity = damp(trail.material.opacity, stage.signal ? 0.75 : 0, 4, dt)
    trail.visible = trail.material.opacity > 0.01
    // Paket telemetri berangkat tiap bacaan; perintah balik saat aktuator berubah.
    const up = (now - live.tickAt) / 1100, down = (now - live.commandAt) / 1000
    ;[[up, false], [down, true]].forEach(([u, back], i) => {
      const m = packets.current[i], on = u >= 0 && u <= 1 && trail.visible
      m.visible = on
      if (!on) return
      const e = u * u * (3 - 2 * u)
      path.getPoint(back ? 1 - e : e, m.position)
      m.scale.setScalar(0.5 + Math.sin(u * Math.PI) * 0.7)
      if (back) m.material.color.set(LABELS[getSim().applied].color)
    })
    // Buzzer berbunyi: tiga busur seperti sinyal pada logo mengembang bergantian.
    arcs.current.forEach((m, i) => {
      const u = ((now / 900 + i * 0.33) % 1)
      const want = live.buzzer ? (1 - u) * 0.95 : 0
      m.material.opacity = damp(m.material.opacity, want, 12, dt)
      m.scale.setScalar(ARC[i] + u * 0.9)
      m.visible = m.material.opacity > 0.01
    })
  })

  return (
    <>
      <group position={DEVICE.toArray()} ref={group}>
        <mesh position={[0, 0.26, -0.12]} castShadow><cylinderGeometry args={[0.045, 0.045, 0.34, 12]} /><meshStandardMaterial color="#c9d3da" metalness={0.4} roughness={0.4} /></mesh>
        <mesh position={[0, 0.4, -0.12]} castShadow><boxGeometry args={[0.5, 0.05, 0.3]} /><meshStandardMaterial color="#c9d3da" metalness={0.4} roughness={0.4} /></mesh>
        <mesh position={[0, 0.33, -0.12]} castShadow><boxGeometry args={[12.1, 0.13, 0.15]} /><meshStandardMaterial color="#8d6039" /></mesh>
        <group rotation-x={TILT}>
          <mesh geometry={body} castShadow><meshStandardMaterial color="#0a1c38" roughness={0.42} /></mesh>
          <mesh geometry={face} position={[0, 0, 0.27]} castShadow><meshStandardMaterial color="#f5f9fc" roughness={0.5} emissive="#dfeaf2" emissiveIntensity={0.22} /></mesh>
          <mesh position={[0, 0.332, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.88, 0.487]} /><meshBasicMaterial map={logo} transparent toneMapped={false} /></mesh>
          {/* kamera */}
          <group position={[-0.56, 0.02, 0.33]}>
            <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.15, 0.16, 0.07, 32]} /><meshStandardMaterial color="#0a1c38" roughness={0.3} /></mesh>
            <mesh position={[0, 0, 0.035]} scale={[1, 1, 0.45]}><sphereGeometry args={[0.1, 28, 20]} /><meshStandardMaterial color="#06203f" roughness={0.06} metalness={0.5} /></mesh>
            <mesh position={[-0.035, 0.035, 0.078]}><circleGeometry args={[0.017, 16]} /><meshBasicMaterial color="#d6f1ff" /></mesh>
          </group>
          {/* DHT11 */}
          <group position={[-0.17, 0.02, 0.35]}>
            <mesh castShadow><boxGeometry args={[0.2, 0.27, 0.08]} /><meshStandardMaterial color="#2f8fe8" roughness={0.6} /></mesh>
            {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => <mesh key={`${r}${c}`} position={[-0.055 + c * 0.055, -0.085 + r * 0.057, 0.041]}><planeGeometry args={[0.036, 0.034]} /><meshBasicMaterial color="#0c3f7c" /></mesh>))}
          </group>
          {/* MQ-135 */}
          <group position={[0.14, 0.02, 0.35]} rotation-x={Math.PI / 2}>
            <mesh castShadow><cylinderGeometry args={[0.105, 0.115, 0.12, 28]} /><meshStandardMaterial color="#c4ced6" metalness={0.75} roughness={0.35} /></mesh>
            <mesh position-y={0.061} rotation-x={-Math.PI / 2}><circleGeometry args={[0.078, 24]} /><meshStandardMaterial color="#7d8a94" metalness={0.6} roughness={0.7} /></mesh>
          </group>
          {/* OLED */}
          <mesh position={[0.53, 0.02, 0.322]}><boxGeometry args={[0.47, 0.27, 0.02]} /><meshStandardMaterial color="#04101f" roughness={0.3} /></mesh>
          <mesh position={[0.53, 0.02, 0.334]}><planeGeometry args={[0.43, 0.215]} /><meshBasicMaterial map={oled.t} toneMapped={false} /></mesh>
          {/* buzzer di sisi kiri dan tombol merah */}
          <mesh position={[-0.86, 0.08, -0.02]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 0.05, 24]} /><meshStandardMaterial color="#16181c" roughness={0.5} /></mesh>
          <mesh position={[-0.87, -0.14, 0.05]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.055, 0.055, 0.06, 20]} /><meshStandardMaterial color="#e23b2e" roughness={0.4} /></mesh>
        </group>
        {ARC.map((_, i) => (
          <mesh key={i} ref={(m) => (arcs.current[i] = m)} position={[-0.2, 0.15, 0.3]} rotation={[0, 0, Math.PI / 4]}>
            <torusGeometry args={[1, 0.045, 8, 32, Math.PI / 2]} /><meshBasicMaterial color="#e23b2e" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>

      <mesh ref={cone} geometry={fill}><meshBasicMaterial color="#00a3ff" transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <lineSegments ref={coneLines} geometry={lines}><lineBasicMaterial color="#0089dc" transparent opacity={0} /></lineSegments>
      <primitive object={trail} />
      {[0, 1].map((i) => <mesh key={i} ref={(m) => (packets.current[i] = m)}><sphereGeometry args={[0.13, 18, 14]} /><meshBasicMaterial color="#00a3ff" toneMapped={false} /></mesh>)}

      {/* laptop hub */}
      <group position={[LAPTOP.x, 1.25, LAPTOP.z]}>
        <mesh position={[0, 0.02, 0.24]} castShadow><boxGeometry args={[1.16, 0.045, 0.72]} /><meshStandardMaterial color="#cfd8df" metalness={0.35} roughness={0.4} /></mesh>
        <mesh position={[0, 0.046, 0.18]} rotation-x={-Math.PI / 2}><planeGeometry args={[1.0, 0.36]} /><meshStandardMaterial color="#26364f" /></mesh>
        <mesh position={[0, 0.405, -0.115]} castShadow><boxGeometry args={[1.16, 0.74, 0.035]} /><meshStandardMaterial color="#0a1c38" roughness={0.4} /></mesh>
        <mesh position={[0, 0.405, -0.096]}><planeGeometry args={[1.1, 0.6875]} /><meshBasicMaterial map={screen} toneMapped={false} fog={false} /></mesh>
      </group>
    </>
  )
}
