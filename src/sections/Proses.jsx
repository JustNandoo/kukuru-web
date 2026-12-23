import { useEffect, useRef, useState } from 'react'
import { useSim, LABELS } from '../sim/sim.js'
import { MODEL } from '../sim/model.js'
import { Judul } from './Cerita.jsx'

const Json = ({ topik, data }) => (
  <div className="json"><span>{topik}</span><pre>{'{\n'}{Object.entries(data).map(([k, v], i, a) => <div key={k}>  <em>"{k}"</em>: <b key={String(v)}>{JSON.stringify(v)}</b>{i < a.length - 1 ? ',' : ''}</div>)}{'}'}</pre></div>
)

function Hutan({ r }) {
  const count = Object.entries(LABELS).map(([k, m]) => [k, m, r.votes.filter((v) => v === k).length])
  return (
    <div className="hutan">
      <div className="pohon" role="img" aria-label={count.map(([, m, n]) => `${m.name} ${n} suara`).join(', ')}>
        {r.votes.map((v, i) => <i key={i} style={{ background: LABELS[v].color, transitionDelay: `${((i % 20) + Math.floor(i / 20)) * 14}ms` }} />)}
      </div>
      <ul>{count.map(([k, m, n]) => <li key={k}><i style={{ background: m.color }} />{m.name}<b>{n}</b></li>)}</ul>
    </div>
  )
}

export default function Proses() {
  const sim = useSim(), r = sim.reading
  const list = useRef(null), path = useRef(null), svg = useRef(null)
  const [geo, setGeo] = useState({ d: '', h: 0, nodes: [] })

  // Jalur sirkuit seperti pada huruf "u" di logo: lurus, belok 45 derajat, berhenti di tiap langkah.
  useEffect(() => {
    const build = () => {
      const top = list.current.getBoundingClientRect().top, wide = innerWidth > 760, X = wide ? [30, 86] : [12, 26]
      const nodes = [...list.current.children].map((li, i) => ({ x: X[i % 2], y: li.getBoundingClientRect().top - top + 30 }))
      let d = `M${nodes[0].x} 0`
      nodes.forEach((n, i) => {
        d += `L${n.x} ${n.y}`
        const q = nodes[i + 1]
        if (q) { const m = (n.y + q.y) / 2, k = Math.abs(q.x - n.x) / 2; d += `L${n.x} ${m - k}L${q.x} ${m + k}` }
      })
      setGeo({ d, h: list.current.offsetHeight, nodes })
    }
    build()
    const ro = new ResizeObserver(build); ro.observe(list.current)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    let id, cur = 0
    const run = () => {
      id = requestAnimationFrame(run)
      const b = list.current.getBoundingClientRect()
      if (b.bottom < -200 || b.top > innerHeight + 200) return
      const y = innerHeight * 0.62 - b.top
      cur += (Math.max(0, Math.min(b.height, y)) - cur) * 0.14
      const total = path.current.getTotalLength()
      path.current.style.strokeDasharray = `${(cur / b.height) * total} ${total}`
      svg.current.querySelectorAll('circle').forEach((c) => c.classList.toggle('lewat', +c.getAttribute('cy') < cur + 4))
      ;[...list.current.children].forEach((li, i) => li.classList.toggle('lewat', (geo.nodes[i]?.y ?? 1e9) < cur + 40))
    }
    id = requestAnimationFrame(run)
    return () => cancelAnimationFrame(id)
  }, [geo])

  if (!r) return null
  const x = r.sensors, m = LABELS[r.label]
  return (
    <section id="cara-kerja" className="proses" data-tone="gelap">
      <div className="proses-kepala">
        <Judul lines={['Perjalanan', 'satu bacaan.']} />
        <p>Setiap dua detik, semua ini terjadi sekali. Angka di bawah sedang berjalan dari kandang simulasimu.</p>
      </div>
      <div className="proses-badan">
        <svg ref={svg} className="jalur" height={geo.h} aria-hidden="true">
          <path d={geo.d} className="dasar" /><path d={geo.d} ref={path} className="isi" />
          {geo.nodes.map((n, i) => <circle key={i} cx={n.x} cy={n.y} r="10" />)}
        </svg>
        <ol ref={list}>
          <li><h3>Alat mengirim</h3><p>ESP32 membaca DHT11 dan MQ-135, lalu mengirim satu pesan kecil lewat MQTT. Belum ada keputusan di sini.</p>
            <Json topik="kukuru/sensor/telemetry" data={{ device_id: 'esp32-01', temp: +x.temperature_c.toFixed(1), hum: +x.humidity_pct.toFixed(1), light: 0, gas: Math.round(x.gas_index) }} /></li>
          <li><h3>Hub menambahkan gerak</h3><p>Komputer hub membandingkan bingkai kamera dengan OpenCV. Skornya digabung dengan bacaan sensor.</p>
            <dl className="gabung"><div><dt>Suhu</dt><dd>{x.temperature_c.toFixed(1)}</dd></div><div><dt>Kelembapan</dt><dd>{x.humidity_pct.toFixed(0)}</dd></div><div><dt>Cahaya</dt><dd>{x.light_pct.toFixed(0)}</dd></div><div><dt>Gas</dt><dd>{x.gas_index.toFixed(0)}</dd></div><div className="baru"><dt>Gerak</dt><dd>{x.motion_score_pct.toFixed(1)}</dd></div></dl></li>
          <li><h3>Seratus pohon memilih</h3><p>Random Forest berisi {MODEL.trees} pohon keputusan. Tiap kotak satu pohon, warnanya pilihan pohon itu untuk bacaan barusan.</p><Hutan r={r} /></li>
          <li><h3>Ditahan sampai yakin</h3><p>Label baru harus muncul tiga kali berturut-turut, dan minimal lima detik sejak perubahan terakhir.</p>
            <p className="yakin" style={{ '--tone': m.color }}>{sim.applied === r.label ? <><b>{m.name}</b> sudah diterapkan</> : <><b>{m.name}</b> baru {sim.streak} dari 3</>}</p></li>
          <li><h3>Perintah turun ke kandang</h3><p>Hub mengirim perintah balik. ESP32 menggerakkan relay kipas, buzzer, dan mengganti tulisan di layarnya.</p>
            <Json topik="kukuru/actuator/command" data={{ label: sim.applied, confidence: +r.confidence.toFixed(2), relay_fan: +r.fan, buzzer: +r.buzzer, oled_line1: LABELS[sim.applied].oled, oled_line2: `KIPAS: ${r.fan ? 'ON' : 'OFF'}` }} /></li>
        </ol>
      </div>
    </section>
  )
}
