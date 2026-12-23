// Keadaan bersama antara gulir halaman, kontrol simulasi, dan adegan 3D. Dibaca per frame, bukan state React.
import * as THREE from 'three'

export const DEVICE = new THREE.Vector3(0, 3.02, -2.95)
export const LENS = new THREE.Vector3(-0.56, 2.74, -2.62)
export const LAPTOP = new THREE.Vector3(-8.7, 1.655, 3.3)

/**
 * Sudut kamera per bab. ox/oy: pergeseran adegan terhadap layar (fraksi lebar/tinggi) agar teks punya ruang.
 * mx: pengganti di layar tegak.
 */
export const SHOTS = {
  hero: { pos: [15.5, 8.2, 24], at: [0, 1.4, 0], fov: 30, ox: 0.245, oy: 0.03, roof: 0, m: { oy: 0.2, k: 1.42 } },
  malam: { pos: [-13, 7.6, 21.5], at: [0, 1.2, 0], fov: 30, ox: -0.262, oy: 0.02, roof: 1, m: { oy: 0.2, k: 1.45 } },
  alat: { pos: [0.75, 1.5, 0.75], at: [0, 2.98, -2.95], fov: 34, ox: 0, oy: 0.035, roof: 1, m: { pos: [0.7, 2.35, 1.5], fov: 50, oy: -0.02 } },
  kamera: { pos: [-0.56, 2.74, -2.62], at: [-0.5, 0.2, 0], fov: 66, ox: 0, oy: 0, roof: 1, pov: true, m: { k: 1 } },
  putusan: { pos: [17, 10.5, 20.5], at: [0, 1.2, 0], fov: 30, ox: 0.245, oy: 0.02, roof: 1, m: { oy: 0.2, k: 1.45 } },
  sim: { pos: [0.5, 11.6, 18.6], at: [0, 0.6, 0], fov: 30, ox: 0, oy: -0.005, roof: 1, m: { k: 2, oy: 0.075 } },
  laptop: { pos: [-8.7, 1.655, 3.62], at: [-8.7, 1.655, 3.2], fov: 40, ox: 0, oy: 0, roof: 1, m: { k: 0.8 } },
  atas: { pos: [0, 21, 0.02], at: [0, 0, 0], fov: 30, ox: 0, oy: 0, roof: 1, m: { k: 1.35, oy: 0.08 } },
  // fokus alat di simulasi
  f_alat: { pos: [2.2, 3.4, 2.4], at: [0, 2.75, -2.9], fov: 32, ox: 0.08, oy: 0, roof: 1, m: { pos: [0.9, 2.7, 0.6], fov: 58, oy: 0.03 } },
  f_kipas: { pos: [0.6, 3.4, 4.6], at: [5.6, 1.9, 0], fov: 32, ox: 0.05, oy: 0, roof: 1, m: { k: 1.6, oy: 0.04 } },
  f_hub: { pos: [-5.9, 3.1, 8.4], at: [-8.4, 1.2, 3.1], fov: 32, ox: 0.08, oy: 0, roof: 1, m: { k: 1.4, oy: 0.04 } },
  f_pakan: { pos: [0.6, 3.6, 7.2], at: [-2.2, 0.7, 0.9], fov: 32, ox: 0.08, oy: 0, roof: 1, m: { k: 1.4, oy: 0.04 } },
}

export const stage = {
  chapters: [], // { el, shot }
  index: 0, // posisi pecahan antar-bab
  current: 'hero',
  visible: true,
  still: false, // kamera sudah diam
  dark: 0,
  view: 'sim', // sudut di mode simulasi
  yaw: 0, pitch: 0, zoom: 1, vyaw: 0,
  cone: 0,
  anchors: {}, // id -> { x, y, on } posisi layar titik alat
  onFrame: new Set(), // pelanggan DOM per frame
  feed: null, // canvas 2D untuk CAM-01 di dashboard
  gl: null,
  loaded: false, born: 0,
}

export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
export const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
