import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { buildHen, buildChick, henMaterials } from './henGeometry.js'
import { birds, feed, stepFlock } from '../sim/flock.js'
import { stage, smooth } from './stage.js'

const FEATHERS = ['#ffffff', '#c8703a', '#fff6e6', '#b45c2e', '#ffffff', '#d98a4e', '#fffaf2', '#a9532b']
const o = new THREE.Object3D()

function useKind(chick) {
  return useMemo(() => {
    const list = birds.filter((b) => b.chick === chick)
    const geo = chick ? buildChick() : buildHen()
    const { mat, depth } = henMaterials(chick)
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4).setUsage(THREE.DynamicDrawUsage)
    const tint = new Float32Array(list.length * 3)
    list.forEach((b, i) => new THREE.Color(chick ? '#ffffff' : FEATHERS[i % FEATHERS.length]).toArray(tint, i * 3))
    geo.setAttribute('iAnim', anim)
    geo.setAttribute('iTint', new THREE.InstancedBufferAttribute(tint, 3))
    const mesh = new THREE.InstancedMesh(geo, mat, list.length)
    mesh.customDepthMaterial = depth
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    return { list, mesh, anim }
  }, [chick])
}

export default function Flock() {
  const hens = useKind(false), chicks = useKind(true)
  const bits = useRef()
  useFrame((_, dt) => {
    stepFlock(Math.min(dt, 0.05))
    const age = (performance.now() - stage.born) / 1000
    for (const { list, mesh, anim } of [hens, chicks]) {
      list.forEach((b, i) => {
        // Kedatangan: ayam muncul satu per satu dengan sedikit pantulan.
        const u = stage.loaded ? Math.max(0, Math.min(1, (age - 0.7 - b.i * 0.045) / 0.55)) : 0
        const s = u === 1 ? 1 : 1 - Math.pow(1 - u, 3) + Math.sin(u * Math.PI) * 0.16
        o.position.set(b.x, 0.03 + b.hop + (1 - u) * 1.4, b.z)
        o.rotation.set(0, b.ry, Math.sin(b.phase) * Math.min(1, b.speed) * 0.05)
        o.scale.setScalar(Math.max(0.0001, s * b.size))
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
        anim.setXYZW(i, b.peck, b.legs, b.wing, b.crouch)
      })
      mesh.instanceMatrix.needsUpdate = true
      anim.needsUpdate = true
    }
    let n = 0
    for (const f of feed) for (const [dx, dz, delay] of f.bits) {
      const t = Math.min(1, Math.max(0, (f.age - delay) / 0.35))
      o.position.set(f.x + dx * (0.3 + 0.7 * t), 0.06 + (1 - t * t) * 1.1, f.z + dz * (0.3 + 0.7 * t))
      o.rotation.set(0, dx * 9, 0)
      o.scale.setScalar(t > 0 ? 1 - smooth(5, 9, f.age + delay * 6) : 0.0001)
      o.updateMatrix()
      bits.current.setMatrixAt(n++, o.matrix)
    }
    bits.current.count = n
    bits.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <primitive object={hens.mesh} />
      <primitive object={chicks.mesh} />
      <instancedMesh ref={bits} args={[undefined, undefined, 120]} frustumCulled={false}>
        <sphereGeometry args={[0.045, 6, 5]} />
        <meshStandardMaterial color="#ffb81f" roughness={0.7} />
      </instancedMesh>
    </>
  )
}
