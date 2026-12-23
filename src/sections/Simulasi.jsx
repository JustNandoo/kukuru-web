import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { stage } from '../scene/stage.js'
import { useChapter, useStageFrame, useTween } from '../ui/hooks.js'
import { useSim, setPreset, LABELS, SENSORS, live } from '../sim/sim.js'
import { birds, feed, scatterFeed, startle, nearestBird } from '../sim/flock.js'
import Icon, { STATUS_ICON } from '../ui/icons.jsx'

export const KONDISI = [['Optimal', 'Normal'], ['Heat_Stress', 'Panas'], ['Cold_Risk', 'Dingin'], ['Bahaya_Anomali', 'Bahaya']]

const TITIK = {
  alat: { nama: 'Kotak Kukuru', peta: [0, -2.9], isi: 'ESP32 membaca sensor dan mengirimnya ke hub lewat MQTT tiap 2 detik.', baris: [['DHT11', 'GPIO 27'], ['MQ-135', 'GPIO 34'], ['Buzzer', 'GPIO 25'], ['OLED', 'GPIO 21, 22']] },
  kipas: { nama: 'Kipas exhaust', peta: [6.1, 0], isi: 'Dinyalakan relay saat model membaca Heat Stress atau Bahaya.', baris: [['Relay', 'GPIO 26'], ['Status', () => (live.fan ? 'Menyala' : 'Mati')]] },
  hub: { nama: 'Laptop hub', peta: [-8.7, 3.2], isi: 'Menggabungkan sensor dan gerak, menjalankan Random Forest, lalu mengirim perintah balik.', baris: [['API', 'FastAPI'], ['Gerak', 'OpenCV'], ['Riwayat', 'SQLite']] },
  pakan: { nama: 'Tempat pakan', peta: [-2.5, 1], isi: 'Bukan bagian dari alat. Tapi saat ayam ramai di sini, skor gerak ikut naik.', baris: [] },
}
const VIEW = [['sim', 'Bebas'], ['atas', 'Dari atas'], ['kamera', 'Kamera']]
const SKALA = { x0: -10.6, z0: -5.6, w: 18.8, h: 11.2 }
const pos = ([x, z]) => ({ left: `${((x - SKALA.x0) / SKALA.w) * 100}%`, top: `${((z - SKALA.z0) / SKALA.h) * 100}%` })

function Denah({ pilih, onPilih }) {
  const c = useRef(null)
  useStageFrame(() => {
    if (!stage.visible || (stage.current !== 'sim' && stage.current !== 'putusan')) return
    const el = c.current, w = el.clientWidth * 2, h = el.clientHeight * 2
    if (el.width !== w) { el.width = w; el.height = h }
    const x = el.getContext('2d'), k = w / SKALA.w
    x.setTransform(k, 0, 0, k, -SKALA.x0 * k, -SKALA.z0 * k)
    x.clearRect(SKALA.x0, SKALA.z0, SKALA.w, SKALA.h)
    x.fillStyle = '#f3e2ba'; x.fillRect(-6, -4, 12, 8)
    // bidang pandang kamera
    if (stage.showCone !== false) {
      x.fillStyle = 'rgba(0,163,255,.2)'; x.beginPath(); x.moveTo(-0.5, -2.7); x.lineTo(4.7, 3.3); x.lineTo(-5.3, 3.3); x.closePath(); x.fill()
    }
    x.lineWidth = 0.2; x.strokeStyle = '#0b2448'; x.lineCap = 'butt'
    x.beginPath(); x.moveTo(1.7, 4); x.lineTo(-6, 4); x.lineTo(-6, -4); x.lineTo(6, -4); x.lineTo(6, -0.95); x.moveTo(6, 0.95); x.lineTo(6, 4); x.lineTo(3.2, 4); x.stroke()
    x.fillStyle = '#e23b2e'; x.beginPath(); x.arc(-2.5, 1, 0.6, 0, 7); x.fill()
    x.fillStyle = '#0091e0'; x.beginPath(); x.arc(2.7, 1.3, 0.48, 0, 7); x.fill()
    x.strokeStyle = '#a5764c'; x.lineWidth = 0.1
    for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-5.4, -2.2 - i * 0.42); x.lineTo(-3.4, -2.2 - i * 0.42); x.stroke() }
    // jalur MQTT
    x.setLineDash([0.22, 0.2]); x.strokeStyle = '#0089dc'; x.lineWidth = 0.08
    x.beginPath(); x.moveTo(-0.6, -3.1); x.quadraticCurveTo(-7.5, -5.2, -8.7, 2.9); x.stroke(); x.setLineDash([])
    x.fillStyle = '#ffb81f'
    for (const f of feed) for (const [dx, dz] of f.bits) x.fillRect(f.x + dx - 0.05, f.z + dz - 0.05, 0.1, 0.1)
    for (const b of birds) {
      x.save(); x.translate(b.x, b.z); x.rotate(-b.ry)
      const s = b.chick ? 0.55 : 1
      x.fillStyle = b.chick ? '#ffc52e' : '#fff'; x.strokeStyle = '#0b2448'; x.lineWidth = 0.07
      x.beginPath(); x.ellipse(0, 0, 0.24 * s, 0.38 * s, 0, 0, 7); x.fill(); x.stroke()
      if (!b.chick) { x.fillStyle = '#e23b2e'; x.beginPath(); x.arc(0, 0.32, 0.1, 0, 7); x.fill() }
      x.restore()
    }
  })
  return (
    <figure className="denah">
      <figcaption>Denah Kandang A1</figcaption>
      <div className="denah-peta">
        <canvas ref={c} aria-label="Denah kandang dilihat dari atas dengan posisi ayam" role="img" />
        {Object.entries(TITIK).map(([id, t]) => (
          <button key={id} style={pos(t.peta)} className={pilih === id ? 'pilih' : ''} onClick={() => onPilih(id)} aria-label={t.nama} title={t.nama}><Icon name={{ alat: 'camera', kipas: 'fan', hub: 'laptop', pakan: 'bowl' }[id]} size={13} stroke={2.4} /></button>
        ))}
      </div>
    </figure>
  )
}

function Angka({ s, v }) {
  const ref = useTween(v, s.dec)
  const off = v < s.ideal[0] ? 'rendah' : v > s.ideal[1] ? 'tinggi' : ''
  return <div className={`angka ${off}`}><span>{s.name}</span><b><i ref={ref}>{v.toFixed(s.dec)}</i><small>{s.unit}</small></b></div>
}

export default function Simulasi() {
  const ref = useChapter('sim'), masuk = useChapter('laptop')
  const pad = useRef(null), hot = useRef({})
  const [view, setView] = useState('sim')
  const [pilih, setPilih] = useState(null)
  const [cone, setCone] = useState(true)
  const sim = useSim()
  const r = sim.reading

  const lihat = useCallback((v, p = null) => { stage.view = p ? `f_${p}` : v; setView(p ? null : v); setPilih(p) }, [])
  useEffect(() => { stage.showCone = cone }, [cone])

  // Seret untuk memutar; ketuk untuk pakan atau mengagetkan ayam.
  useEffect(() => {
    const el = pad.current, ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45), hit = new THREE.Vector3()
    let down = null
    const start = (e) => { down = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t: e.timeStamp, moved: false } }
    const move = (e) => {
      if (!down) return
      const dx = e.clientX - down.px, dy = e.clientY - down.py
      if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down.moved = true; el.setPointerCapture(e.pointerId); el.classList.add('seret') }
      if (down.moved && stage.view === 'sim') {
        stage.yaw -= dx * 0.005
        stage.vyaw = (-dx * 0.005) / Math.max(0.008, (e.timeStamp - down.t) / 1000)
        if (e.pointerType === 'mouse') stage.pitch = Math.max(-0.7, Math.min(0.35, stage.pitch - dy * 0.004))
      }
      down.px = e.clientX; down.py = e.clientY; down.t = e.timeStamp
    }
    const end = (e) => {
      if (down && !down.moved && e.type === 'pointerup' && stage.camera) {
        ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
        ray.setFromCamera(ndc, stage.camera)
        if (ray.ray.intersectPlane(ground, hit)) {
          const b = nearestBird(hit.x, hit.z)
          if (b) startle(b)
          else if (Math.abs(hit.x) < 6 && Math.abs(hit.z) < 4.2) scatterFeed(hit.x, hit.z)
        }
      }
      if (down && e.timeStamp - down.t > 60) stage.vyaw = 0
      down = null; el.classList.remove('seret')
    }
    el.addEventListener('pointerdown', start); el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end)
    return () => { el.removeEventListener('pointerdown', start); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end) }
  }, [])

  const box = useRef(null)
  useStageFrame(() => {
    const on = stage.current === 'sim'
    box.current.classList.toggle('aktif', on)
    if (!on) return
    for (const id in TITIK) {
      const a = stage.anchors[id], b = hot.current[id]
      if (a && b) b.style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -50%)`
    }
  })

  const m = LABELS[sim.applied], t = pilih && TITIK[pilih]
  return (
    <>
      <section ref={ref} id="simulasi" className="bab bab-sim" aria-label="Simulasi kandang">
        <div className="bab-isi" ref={box}>
          <div className="sim-pad" ref={pad} />
          {Object.entries(TITIK).map(([id, x]) => (
            <button key={id} ref={(e) => (hot.current[id] = e)} className={`titik ${pilih === id ? 'pilih' : ''}`} onClick={() => lihat('sim', pilih === id ? null : id)} tabIndex={view === 'kamera' ? -1 : 0} hidden={view === 'kamera'}>
              <i /><span>{x.nama}</span>
            </button>
          ))}

          <div className="sim-kepala">
            <h2 className="judul in"><span className="baris">Silakan masuk.</span></h2>
            {t ? (
              <div className="kartu-titik" key={pilih}>
                <button className="tutup" onClick={() => lihat('sim')} aria-label="Tutup"><Icon name="close" size={16} /></button>
                <h3>{t.nama}</h3>
                <p>{t.isi}</p>
                {t.baris.length > 0 && <dl>{t.baris.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{typeof b === 'function' ? b() : b}</dd></div>)}</dl>}
              </div>
            ) : <p className="petunjuk">Seret untuk memutar kandang. Ketuk lantai untuk menebar pakan, atau ketuk ayamnya kalau tega.</p>}
          </div>

          <Denah pilih={pilih} onPilih={(id) => lihat('sim', id)} />

          <div className="sim-bawah">
            <div className="pilih-kondisi" role="radiogroup" aria-label="Kondisi kandang">
              {KONDISI.map(([k, n]) => (
                <button key={k} role="radio" aria-checked={sim.preset === k} style={{ '--tone': LABELS[k].color }} onClick={() => setPreset(k)}><Icon name={STATUS_ICON[k]} size={18} stroke={2.3} />{n}</button>
              ))}
            </div>
            {r && (
              <div className="sim-baca" style={{ '--tone': m.color }}>
                <div className="sim-status"><span>Status diterapkan</span><b>{m.name}</b></div>
                {SENSORS.map((s) => <Angka key={s.key} s={s} v={r.sensors[s.key]} />)}
                <div className={`angka ${r.fan ? 'nyala' : ''}`}><span>Kipas</span><b>{r.fan ? 'Menyala' : 'Mati'}</b></div>
                <div className={`angka ${r.buzzer ? 'nyala' : ''}`}><span>Buzzer</span><b>{r.buzzer ? 'Menyala' : 'Mati'}</b></div>
              </div>
            )}
            <div className="sim-alat">
              <div className="segmen" role="radiogroup" aria-label="Sudut pandang">{VIEW.map(([v, n]) => <button key={v} role="radio" aria-checked={view === v} onClick={() => lihat(v)}>{n}</button>)}</div>
              <button className="bulat" onClick={() => { stage.zoom = Math.min(2.4, stage.zoom * 1.25) }} disabled={view !== 'sim'} aria-label="Perbesar"><Icon name="plus" /></button>
              <button className="bulat" onClick={() => { stage.zoom = Math.max(0.75, stage.zoom / 1.25) }} disabled={view !== 'sim'} aria-label="Perkecil"><Icon name="minus" /></button>
              <button className={`bulat ${cone ? 'hidup' : ''}`} onClick={() => setCone(!cone)} aria-pressed={cone} aria-label="Tampilkan bidang pandang kamera" title="Bidang pandang kamera"><Icon name="camera" /></button>
            </div>
          </div>
        </div>
      </section>
      <section ref={masuk} className="bab bab-laptop" aria-hidden="true"><div className="bab-isi" /></section>
    </>
  )
}
