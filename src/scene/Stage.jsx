import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Coop from './Coop.jsx'
import Device from './Device.jsx'
import Flock from './Flock.jsx'
import { stage, SHOTS, LENS, damp, smooth } from './stage.js'
import { live, stepEnv } from '../sim/sim.js'
import { comfort } from '../sim/flock.js'

const C = (h) => new THREE.Color(h)
const SKY = {
  day: [C('#8fd2fb'), C('#f0f9ff')], heat: [C('#ffb066'), C('#fff1d8')], night: [C('#06173a'), C('#2a62a0')], gas: [C('#cf7a58'), C('#f3e6a8')],
}
const ANCHORS = {
  kamera: [-0.56, 2.77, -2.66], dht: [-0.17, 2.76, -2.66], mq: [0.14, 2.76, -2.64], oled: [0.53, 2.77, -2.7], buzzer: [-0.88, 3.08, -2.92],
  alat: [0, 3.45, -2.8], kipas: [6.1, 2.95, 0], hub: [-8.7, 2.1, 3.2], pakan: [-2.5, 1.35, 1],
}

function Sky() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { top: { value: C('#8fd2fb') }, bot: { value: C('#f0f9ff') } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `uniform vec3 top, bot; varying vec2 v;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(.05, 1., v.y)) + (h(gl_FragCoord.xy) - .5) / 255., 1.);
      #include <colorspace_fragment>
      }`,
  }), [])
  const a = useMemo(() => new THREE.Color(), [])
  useFrame(() => {
    const c = comfort(), d = stage.dark
    for (const [i, u] of [[0, mat.uniforms.top], [1, mat.uniforms.bot]]) {
      a.copy(SKY.day[i]).lerp(SKY.heat[i], c.heat).lerp(SKY.gas[i], c.gas).lerp(SKY.night[i], d)
      u.value.copy(a)
    }
  })
  return <mesh material={mat} frustumCulled={false} renderOrder={-10}><planeGeometry args={[2, 2]} /></mesh>
}

function Lights() {
  const sun = useRef(), hemi = useRef(), haze = useRef()
  const puff = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g; x.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
  const warm = useMemo(() => [C('#fff6e6'), C('#ffc98a'), C('#7fa8e8')], [])
  useFrame(() => {
    const c = comfort(), d = stage.dark, t = performance.now() / 1000
    sun.current.color.copy(warm[0]).lerp(warm[1], c.heat * 0.8).lerp(warm[2], d)
    sun.current.intensity = 2.7 - d * 1.95
    hemi.current.intensity = 1.55 - d * 0.95
    hemi.current.color.set('#e8f6ff').lerp(warm[2], d)
    haze.current.children.forEach((s, i) => {
      s.position.set(Math.sin(t * 0.13 + i * 2.1) * 4.2, 0.55 + 0.25 * Math.sin(t * 0.3 + i), Math.cos(t * 0.11 + i * 1.3) * 2.6)
      s.material.opacity = c.gas * 0.42
      s.visible = c.gas > 0.02
    })
  })
  return (
    <>
      <hemisphereLight ref={hemi} args={['#e8f6ff', '#d9d3c4', 1.5]} />
      <directionalLight ref={sun} position={[7.5, 13, 9.5]} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.035} shadow-radius={5}>
        <orthographicCamera attach="shadow-camera" args={[-13, 13, 10, -10, 1, 36]} />
      </directionalLight>
      <group ref={haze}>
        {[...Array(9)].map((_, i) => <sprite key={i} scale={[4.6, 1.7, 1]}><spriteMaterial map={puff} color="#d8cf4a" transparent opacity={0} depthWrite={false} /></sprite>)}
      </group>
    </>
  )
}

const FEED_W = 640, FEED_H = 360

function Rig() {
  const { gl, scene, camera, size } = useThree()
  const s = useRef({ pos: new THREE.Vector3(26, 13, 30), at: new THREE.Vector3(0.4, 1.5, 0), fov: 30, ox: 0, oy: 0 })
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), a: new THREE.Vector3(), p2: new THREE.Vector3(), a2: new THREE.Vector3(), sph: new THREE.Spherical(), v: new THREE.Vector3(), last: new THREE.Vector3() }), [])
  const pov = useMemo(() => {
    const c = new THREE.PerspectiveCamera(62, FEED_W / FEED_H, 0.05, 60)
    c.position.copy(LENS); c.lookAt(-0.5, 0.2, 0); c.updateMatrixWorld()
    return c
  }, [])
  const feedAt = useRef(0)
  useEffect(() => { stage.gl = gl; stage.camera = camera }, [gl, camera])

  const resolve = (name, tall, p, a) => {
    const d = SHOTS[name], m = tall ? d.m ?? {} : {}, pendek = m.oy === 0.2 && size.height < 700, k = (m.k ?? 1) * (pendek ? 1.12 : 1)
    a.set(...d.at); p.set(...(m.pos ?? d.pos)).sub(a).multiplyScalar(k).add(a)
    return { fov: m.fov ?? d.fov, ox: tall ? 0 : d.ox, oy: tall ? (m.oy ?? 0) + (pendek ? 0.09 : 0) : d.oy, roof: d.roof }
  }

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05)
    stepEnv(dt)
    const env = live.env
    stage.dark = 1 - smooth(26, 58, env.light_pct)

    // Posisi gulir menjadi posisi di antara dua bab.
    const ch = stage.chapters, mid = window.scrollY + size.height / 2
    let i = 0
    while (i < ch.length - 1 && mid >= ch[i + 1].c) i++
    const next = ch[Math.min(i + 1, ch.length - 1)]
    const f = ch.length && next !== ch[i] ? smooth(0.28, 0.8, (mid - ch[i].c) / (next.c - ch[i].c)) : 0
    const nameOf = (c) => (c?.shot === 'sim' ? stage.view : c?.shot ?? 'hero')
    const tall = size.width / size.height < 0.9
    const A = nameOf(ch[i]), B = nameOf(next)
    const a = resolve(A, tall, tmp.p, tmp.a), b = resolve(B, tall, tmp.p2, tmp.a2)
    stage.current = f < 0.5 ? ch[i]?.shot ?? 'hero' : next.shot
    const shot = f < 0.5 ? A : B
    tmp.p.lerp(tmp.p2, f); tmp.a.lerp(tmp.a2, f)
    const L = (k) => a[k] + (b[k] - a[k]) * f

    // Putar dan perbesar dengan tangan pada sudut bebas.
    stage.yaw += stage.vyaw * dt
    stage.vyaw *= Math.exp(-dt * 4)
    const free = stage.current === 'sim' && stage.view === 'sim'
    if (!free) { stage.yaw = damp(stage.yaw, 0, 3, dt); stage.pitch = damp(stage.pitch, 0, 3, dt); stage.zoom = damp(stage.zoom, 1, 3, dt) }
    if (Math.abs(stage.yaw) + Math.abs(stage.pitch) + Math.abs(stage.zoom - 1) > 0.0005) {
      tmp.sph.setFromVector3(tmp.v.copy(tmp.p).sub(tmp.a))
      tmp.sph.theta += stage.yaw
      tmp.sph.phi = Math.max(0.25, Math.min(1.45, tmp.sph.phi + stage.pitch))
      tmp.sph.radius /= stage.zoom
      tmp.p.setFromSpherical(tmp.sph).add(tmp.a)
    }

    const S = s.current, k = stage.loaded ? 1 - Math.exp(-dt * 3.4) : 0
    S.pos.lerp(tmp.p, k); S.at.lerp(tmp.a, k)
    S.fov += (L('fov') - S.fov) * k; S.ox += (L('ox') - S.ox) * k; S.oy += (L('oy') - S.oy) * k
    stage.roof = L('roof')
    stage.cone = (shot === 'sim' || shot === 'atas') && stage.showCone !== false ? 1 : 0
    stage.signal = ['sim', 'atas', 'f_hub', 'putusan'].includes(shot)

    camera.position.copy(S.pos)
    camera.fov = S.fov
    camera.near = 0.05; camera.far = 120
    camera.aspect = size.width / size.height
    camera.setViewOffset(size.width, size.height, -S.ox * size.width, S.oy * size.height, size.width, size.height)
    camera.lookAt(S.at)
    camera.updateMatrixWorld()
    stage.still = tmp.last.distanceTo(S.pos) < 0.0015 + dt * 0.02
    tmp.last.copy(S.pos)

    if (stage.visible) for (const id in ANCHORS) {
      tmp.v.set(...ANCHORS[id]).project(camera)
      const o = (stage.anchors[id] ??= {})
      o.x = (tmp.v.x * 0.5 + 0.5) * size.width; o.y = (-tmp.v.y * 0.5 + 0.5) * size.height; o.on = tmp.v.z < 1
    }
    stage.onFrame.forEach((fn) => fn(dt))
  })

  // Render manual: CAM-01 ke canvas dashboard dulu, lalu panggung utama. Tidak ada yang digambar saat keduanya di luar layar.
  useFrame(() => {
    const now = performance.now()
    if (stage.feed && now - feedAt.current > 45) {
      feedAt.current = now
      const pr = gl.getPixelRatio(), el = gl.domElement
      const w = Math.min(FEED_W, el.width), h = Math.min(Math.round((w * FEED_H) / FEED_W), el.height)
      gl.setScissorTest(true)
      gl.setViewport(0, 0, w / pr, h / pr); gl.setScissor(0, 0, w / pr, h / pr)
      gl.render(scene, pov)
      stage.feed(el, 0, el.height - h, w, h)
      gl.setScissorTest(false)
      gl.setViewport(0, 0, size.width, size.height)
    }
    if (stage.visible) { gl.render(scene, camera); stage.afterRender?.(gl.domElement) }
  }, 1)
  return null
}

function Ready({ onReady }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let live = true
    gl.compileAsync(scene, camera).catch(() => {}).then(() => live && requestAnimationFrame(onReady))
    return () => { live = false }
  }, [])
  return null
}

export default function Stage({ onReady }) {
  return (
    <div className="stage" aria-hidden="true">
      <Canvas shadows="percentage" dpr={[1, 1.75]} gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
        camera={{ position: [26, 13, 30], fov: 30 }}>
        <Suspense fallback={null}>
          <Sky />
          <Lights />
          <Coop />
          <Device />
          <Flock />
          <Rig />
          <Ready onReady={onReady} />
        </Suspense>
      </Canvas>
    </div>
  )
}
