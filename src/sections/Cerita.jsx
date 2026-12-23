import { useEffect, useRef, useState } from 'react'
import { stage } from '../scene/stage.js'
import { useChapter, useReveal, useStageFrame } from '../ui/hooks.js'
import { useSim, LABELS, live } from '../sim/sim.js'
import { createMotionDiff } from '../scene/motionDiff.js'
import Icon from '../ui/icons.jsx'

/** Judul yang naik kata demi kata dari balik garisnya. */
export function Judul({ as: T = 'h2', lines, className = '' }) {
  const ref = useReveal()
  let n = 0
  return (
    <T ref={ref} className={`judul ${className}`} aria-label={lines.join(' ')}>
      {lines.map((l, i) => (
        <span className="baris" key={i} aria-hidden="true">
          {l.split(' ').map((w, k) => <span className="kata" key={k}><span style={{ '--n': n++ }}>{w}</span></span>)}
        </span>
      ))}
    </T>
  )
}

function Bab({ shot, className = '', children, id }) {
  const ref = useChapter(shot)
  return <section ref={ref} id={id} className={`bab bab-${shot} ${className}`}><div className="bab-isi">{children}</div></section>
}

const BAGIAN = [
  { id: 'kamera', t: 'ESP32-CAM', d: 'Mengirim gambar kandang ke hub.', at: [6, 13] },
  { id: 'dht', t: 'DHT11', d: 'Suhu dan kelembapan, tiap 2 detik.', at: [30, 13] },
  { id: 'mq', t: 'MQ-135', d: 'Indeks gas, termasuk amonia.', at: [54, 13] },
  { id: 'oled', t: 'Layar OLED', d: 'Status terbaca langsung di kandang.', at: [79, 13] },
  { id: 'buzzer', t: 'Buzzer', d: 'Berbunyi saat kondisi bahaya.', at: [6, 27] },
]

function Alat() {
  const lines = useRef([]), dots = useRef([]), labels = useRef([]), box = useRef(null)
  useStageFrame(() => {
    const el = box.current, on = stage.current === 'alat'
    el.classList.toggle('aktif', on && stage.still)
    if (!on) return
    const r = el.getBoundingClientRect()
    BAGIAN.forEach((b, i) => {
      const a = stage.anchors[b.id], l = labels.current[i]
      if (!a || !l) return
      const x = a.x - r.left, y = a.y - r.top
      dots.current[i].setAttribute('cx', x); dots.current[i].setAttribute('cy', y)
      const side = b.at[0] < 20 ? 'kiri' : b.at[0] > 70 ? 'kanan' : 'atas'
      const lx = side === 'kiri' ? l.offsetLeft + l.offsetWidth + 10 : side === 'kanan' ? l.offsetLeft - 10 : l.offsetLeft + 2
      const ly = side === 'atas' ? l.offsetTop + l.offsetHeight + 8 : l.offsetTop + 13
      // Belokan 45 derajat, seperti jalur sirkuit di huruf "u" pada logo.
      const dx = x - lx, dy = y - ly, m = Math.min(Math.abs(dx), Math.abs(dy))
      const mx = side === 'atas' ? lx : x - Math.sign(dx) * m, my = side === 'atas' ? y - Math.sign(dy) * m : ly
      lines.current[i].setAttribute('d', `M${lx} ${ly}L${mx} ${my}L${x} ${y}`)
    })
  })
  return (
    <div className="alat" ref={box}>
      <svg className="alat-garis" aria-hidden="true">
        {BAGIAN.map((b, i) => <g key={b.id} style={{ '--n': i }}><path ref={(e) => (lines.current[i] = e)} pathLength="1" /><circle ref={(e) => (dots.current[i] = e)} r="5" /></g>)}
      </svg>
      <ul>{BAGIAN.map((b, i) => (
        <li key={b.id} ref={(e) => (labels.current[i] = e)} style={{ '--n': i, '--x': `${b.at[0]}%`, '--y': `${b.at[1]}%` }}><b>{b.t}</b><span>{b.d}</span></li>
      ))}</ul>
    </div>
  )
}

function KameraHud() {
  const canvas = useRef(null), pct = useRef(null), note = useRef(null), wrap = useRef(null)
  useEffect(() => {
    const diff = createMotionDiff()
    let last = 0, calm = 0
    const run = (el) => {
      const on = stage.current === 'kamera' || (stage.current === 'sim' && stage.view === 'kamera'), now = performance.now()
      const c = canvas.current
      wrap.current.classList.toggle('aktif', on)
      wrap.current.classList.toggle('di-sim', stage.current === 'sim')
      if (!on) { calm = 0; return }
      if (now - last < 66) return
      last = now
      calm = stage.still ? calm + 1 : 0
      const ctx = c.getContext('2d')
      ctx.clearRect(0, 0, c.width, c.height)
      if (calm < 4) { diff.reset(); note.current.textContent = 'Kamera bergerak, tunggu gambar stabil'; pct.current.textContent = '–'; return }
      diff.step(el, 0, 0, el.width, el.height)
      diff.paint(ctx, c.width, c.height)
      note.current.textContent = 'Area sian: piksel yang berubah'
      pct.current.textContent = `${diff.pct.toFixed(2).replace('.', ',')}%`
    }
    stage.afterRender = run
    return () => { stage.afterRender = null }
  }, [])
  return (
    <div className="hud" ref={wrap} aria-hidden="true">
      <canvas ref={canvas} width="640" height="360" />
      <div className="hud-atas"><b>CAM-01</b><span>Kandang A1</span></div>
      <div className="hud-angka"><span ref={pct}>–</span><small ref={note}>Area sian: piksel yang berubah</small></div>
    </div>
  )
}

const TELUR = 'M20 3C11 3 4 18 4 29a16 16 0 0 0 32 0C36 18 29 3 20 3z'
function TigaKali() {
  const sim = useSim()
  const now = sim.reading?.label ?? 'Optimal', m = LABELS[now]
  const done = sim.applied === now
  const n = done ? 3 : sim.streak
  return (
    <div className="tiga" style={{ '--tone': m.color }}>
      <div className="telur" role="img" aria-label={`${n} dari 3 prediksi sama`}>
        {[0, 1, 2].map((i) => <svg key={i} viewBox="0 0 40 48" className={i < n ? 'isi' : ''}><path d={TELUR} /><path d={TELUR} className="telur-isi" /></svg>)}
      </div>
      <p><b>{m.name}</b>{done ? (live.fan ? 'Kipas menyala.' : 'Aktuator mengikuti label ini.') : `Prediksi sama ${n} dari 3, kipas masih menunggu.`}</p>
    </div>
  )
}

export default function Cerita() {
  return (
    <>
      <Bab shot="hero" id="atas">
        <div className="hero-teks">
          <Judul as="h1" className="besar" lines={['Ayam tak bisa', 'bilang', 'kepanasan.']} />
          <p className="muncul">Kukuru membaca udara dan gerak ayam di kandang setiap dua detik. Begitu kondisinya berubah, kipas menyala sendiri dan kabarnya sampai ke dashboard.</p>
          <div className="aksi muncul">
            <a className="tombol" href="#simulasi">Main di kandang</a>
            <a className="taut" href="#dashboard">Lihat dashboard <Icon name="arrow" size={17} /></a>
          </div>
        </div>
      </Bab>

      <Bab shot="malam">
        <div className="kolom kanan">
          <Judul lines={['Jam dua pagi,', 'siapa yang', 'jaga kandang?']} />
          <p>Panas dan lembap membuat ayam terengah. Udara dingin membuat mereka bergerombol. Amonia mengganggu napas. Ayam yang lesu sering baru ketahuan besok paginya.</p>
          <p className="fakta"><b>4,06 juta ton</b> ayam ras pedaging dihasilkan Indonesia pada 2025. <cite>BPS, 2026</cite></p>
        </div>
      </Bab>

      <Bab shot="alat">
        <Alat />
        <div className="kolom bawah">
          <Judul lines={['Satu kotak di plafon,', 'miring 45°.']} />
          <p>Tergantung di atas kandang, jauh dari paruh, dengan kamera menghadap kawanan.</p>
        </div>
      </Bab>

      <Bab shot="kamera">
        <KameraHud />
        <div className="kolom bawah">
          <Judul lines={['Kamera tidak menghitung ayam.', 'Ia mengukur gerak.']} />
          <p>Tiap bingkai dibandingkan dengan bingkai sebelumnya. Makin banyak piksel berubah, makin aktif kandangnya. Overlay di layar ini sungguh dihitung, bukan video.</p>
        </div>
      </Bab>

      <Bab shot="putusan">
        <div className="kolom">
          <Judul lines={['Tiga kali yakin,', 'baru bertindak.']} />
          <p>Satu bacaan aneh belum cukup. Label baru harus muncul tiga kali berturut-turut sebelum kipas atau buzzer berubah, jadi kipas tidak nyala-mati tanpa alasan.</p>
          <TigaKali />
        </div>
      </Bab>
    </>
  )
}
