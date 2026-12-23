import { useEffect, useMemo, useRef, useState } from 'react'
import { stage } from '../scene/stage.js'
import { createMotionDiff } from '../scene/motionDiff.js'
import { useSim, setPreset, setProfile, setBase, setOverride, cycleTarget, LABELS, SENSORS } from '../sim/sim.js'
import { KONDISI } from './Simulasi.jsx'
import { Judul } from './Cerita.jsx'
import { jam, useOnScreen, useTween } from '../ui/hooks.js'
import Icon, { STATUS_ICON } from '../ui/icons.jsx'

const koma = (v, d) => v.toFixed(d).replace('.', ',')
const Num = ({ v, d = 0 }) => <span ref={useTween(v, d)}>{koma(v, d)}</span>

/* ---------------------------------------------------------------- sidebar */
const POLA = [['cycle', 'Siklus'], ['dynamic', 'Dinamis'], ['manual', 'Manual']]
const POLA_KET = {
  cycle: 'Siklus 3 menit: normal, panas, bahaya, dingin, lalu pulih.',
  dynamic: 'Nilai naik turun di sekitar kondisi yang dipilih.',
  manual: 'Nilai mengikuti slider di bawah.',
}
const SLIDER = [['temperature_c', 'Suhu', '°C', 15, 42, 0.1], ['humidity_pct', 'Kelembapan', '%', 20, 99, 1], ['gas_index', 'Indeks gas', 'idx', 0, 1000, 5]]

function Sisi({ sim }) {
  return (
    <aside className="d-sisi"><div className="d-lekat">
      <div className="d-merek"><img src="./img/logo.webp" alt="" width="58" height="32" /><div><b>Kukuru</b><span>Smart poultry AIoT</span></div></div>
      <div className="d-grup">
        <h4>Pola data simulasi</h4>
        <div className="segmen" role="radiogroup" aria-label="Pola data">{POLA.map(([k, n]) => <button key={k} role="radio" aria-checked={sim.profile === k} onClick={() => setProfile(k)}>{n}</button>)}</div>
        <p>{POLA_KET[sim.profile]}</p>
      </div>
      <div className="d-grup">
        <h4>Kondisi</h4>
        <div className="d-preset">{KONDISI.map(([k, n]) => <button key={k} aria-pressed={sim.preset === k} onClick={() => setPreset(k)}>{n}</button>)}</div>
      </div>
      <div className="d-grup d-slider">
        {SLIDER.map(([k, n, u, lo, hi, st]) => (
          <label key={k}><span>{n}<b>{koma(sim.base[k], st < 1 ? 1 : 0)} {u}</b></span>
            <input type="range" min={lo} max={hi} step={st} value={sim.base[k]} onChange={(e) => setBase(k, +e.target.value)} style={{ '--v': `${((sim.base[k] - lo) / (hi - lo)) * 100}%` }} />
          </label>
        ))}
        <p>Aktivitas tidak punya slider. Angkanya dihitung dari gerak ayam di kandang simulasi.</p>
      </div>
    </div></aside>
  )
}

/* ----------------------------------------------------------------- status */
function Status({ sim }) {
  const r = sim.reading, m = LABELS[r.label], conf = r.confidence * 100
  const devs = SENSORS.map((s) => {
    const v = r.sensors[s.key], [lo, hi] = s.ideal
    return { ...s, v, gap: v < lo ? lo - v : v > hi ? v - hi : 0, dir: v < lo ? 'rendah' : v > hi ? 'tinggi' : '' }
  })
  const off = devs.filter((d) => d.dir)
  const kunci = sim.override ? 'Aktuator dikendalikan manual' : sim.applied !== r.label ? `Menunggu konsisten ${sim.streak}/3 sebelum aktuator berubah` : 'Konsisten 3/3, aktuator mengikuti label ini'
  return (
    <div className="d-status" style={{ '--tone': m.color }}>
      <div className="d-utama">
        <span className="d-k">Status kandang</span>
        <div className="d-label" key={r.label}><i><Icon name={STATUS_ICON[r.label]} size={20} stroke={2.4} /></i><strong>{m.name}</strong></div>
        <p>{m.desc}</p>
        <div className="d-akt">
          <span><Icon name="fan" size={16} />Kipas<b className={r.fan ? 'on' : ''}>{r.fan ? 'Menyala' : 'Mati'}</b></span>
          <span><Icon name="buzzer" size={16} />Buzzer<b className={r.buzzer ? 'on' : ''}>{r.buzzer ? 'Menyala' : 'Mati'}</b></span>
        </div>
        <small>{kunci}</small>
      </div>
      <div className="d-yakin">
        <span className="d-k">Keyakinan model</span>
        <div className="d-besar"><Num v={conf} /><small>%</small></div>
        <div className="d-segmen" aria-hidden="true">{[...Array(16)].map((_, i) => <i key={i} className={conf >= ((i + 1) * 100) / 16 ? 'isi' : ''} style={{ '--i': i }} />)}</div>
        <p>{r.votes.filter((v) => v === r.label).length} dari {r.votes.length} pohon memilih {m.name}</p>
      </div>
      <div className="d-ringkas">
        <span className="d-k">Ringkasan sensor</span>
        <p>{off.length ? `${off.length} dari 4 sensor di luar rentang ideal` : 'Semua dalam rentang ideal'}</p>
        <ul>{devs.map((d) => <li key={d.key} className={d.dir}><Icon name={d.icon} size={16} /><span>{d.name}</span><b>{koma(d.v, d.dec)}<small>{d.unit}</small></b></li>)}</ul>
      </div>
    </div>
  )
}

function Kartu({ s, sim }) {
  const h = sim.history.slice(-40).map((r) => r.sensors[s.key]), v = h.at(-1), d = v - (h.at(-2) ?? v)
  const lo = Math.min(...h), span = Math.max(...h) - lo || 1
  const pts = h.map((y, i) => `${(i / (h.length - 1)) * 200},${32 - ((y - lo) / span) * 28}`).join(' ')
  const [a, b] = s.scale, p = (x) => `${Math.max(0, Math.min(100, ((x - a) / (b - a)) * 100))}%`
  const st = v < s.ideal[0] ? 'rendah' : v > s.ideal[1] ? 'tinggi' : ''
  return (
    <div className={`d-kartu ${st}`}>
      <header><Icon name={s.icon} size={17} /><span>{s.name}</span><em>{Number(Math.abs(d).toFixed(s.dec)) === 0 ? '±' : d > 0 ? '+' : '−'}{koma(Math.abs(d), s.dec)}</em></header>
      <div className="d-nilai"><Num v={v} d={s.dec} /><small>{s.unit}</small></div>
      <p>{st ? `${koma(st === 'rendah' ? s.ideal[0] - v : v - s.ideal[1], s.dec)} di ${st === 'rendah' ? 'bawah' : 'atas'} ideal` : 'Normal'}</p>
      <svg viewBox="0 0 200 36" preserveAspectRatio="none" aria-hidden="true"><polygon points={`0,36 ${pts} 200,36`} fill={s.color} opacity=".12" /><polyline points={pts} fill="none" stroke={s.color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg>
      <div className="d-rentang"><i style={{ left: p(s.ideal[0]), width: `${((s.ideal[1] - s.ideal[0]) / (b - a)) * 100}%` }} /><b style={{ left: p(v) }} /></div>
      <footer><span>{a}</span><span>ideal {s.ideal[0]}–{s.ideal[1]}</span><span>{b}</span></footer>
    </div>
  )
}

/* ----------------------------------------------------------------- kamera */
function Kamera({ sim }) {
  const wrap = useRef(null), canvas = useRef(null), pct = useRef(null)
  const [src, setSrc] = useState('sim')
  const on = useOnScreen(wrap, '80px')
  useEffect(() => {
    if (!on || src !== 'sim') return
    const diff = createMotionDiff(), ctx = canvas.current.getContext('2d')
    let n = 0
    stage.feed = (el, x, y, w, h) => {
      ctx.drawImage(el, x, y, w, h, 0, 0, 640, 360)
      diff.step(el, x, y, w, h)
      diff.paint(ctx, 640, 360)
      if (n++ % 8 === 0 && pct.current) pct.current.textContent = koma(diff.pct, 2)
    }
    return () => { stage.feed = null }
  }, [on, src])
  return (
    <div className="d-panel d-kamera" ref={wrap}>
      <header><h4>CAM-01 <span>Kandang A1</span></h4>
        <div className="segmen kecil" role="radiogroup" aria-label="Sumber gambar">
          <button role="radio" aria-checked={src === 'sim'} onClick={() => setSrc('sim')}>Simulasi</button>
          <button role="radio" aria-checked={src === 'video'} onClick={() => setSrc('video')}>Rekaman asli</button>
        </div>
      </header>
      <div className="d-layar">
        <canvas ref={canvas} width="640" height="360" hidden={src !== 'sim'} role="img" aria-label="Pandangan kamera di kandang simulasi" />
        {src === 'video' && <video src="./video/kandang.mp4" autoPlay muted loop playsInline aria-label="Rekaman kandang ayam dengan area gerak ditandai garis sian" />}
      </div>
      <p>{src === 'sim' ? <>Area sian: piksel berubah, <b ref={pct}>0,00</b>% per bingkai. Aktivitas {koma(sim.reading.sensors.motion_score_pct, 1)}%.</> : 'Rekaman kandang ayam sungguhan yang diproses hub Kukuru. Garis sian menandai gerakan terukur.'}</p>
    </div>
  )
}

function Kontrol({ sim }) {
  const { fan, buzzer } = sim.reading, o = sim.override
  const a = o ?? { fan, buzzer }
  const flip = (k) => setOverride({ ...a, [k]: !a[k] })
  return (
    <div className="d-panel d-kontrol">
      <header><h4>Kontrol kandang</h4><span>{o ? 'Manual' : 'Otomatis'}</span></header>
      <div className="d-saklar">
        {[['fan', 'Kipas exhaust', 'fan', '#009FE3'], ['buzzer', 'Buzzer', 'buzzer', '#dc2626']].map(([k, n, ic, c]) => (
          <button key={k} role="switch" aria-checked={a[k]} onClick={() => flip(k)} style={{ '--c': c }} className={a[k] ? 'on' : ''}>
            <i className={k === 'fan' && a.fan ? 'putar' : ''}><Icon name={ic} size={22} stroke={1.9} /></i><b>{n}</b><span>{a[k] ? 'Menyala' : 'Mati'}</span>
          </button>
        ))}
      </div>
      <button className="d-auto" disabled={!o} onClick={() => setOverride(null)}>Kembali ke otomatis</button>
    </div>
  )
}

function Peluang({ sim }) {
  return (
    <div className="d-panel d-peluang">
      <header><h4>Probabilitas kelas</h4><span>Random Forest</span></header>
      {Object.entries(LABELS).map(([k, m]) => {
        const p = sim.reading.probs[k] * 100
        return <div key={k} className={`d-bar ${k === sim.reading.label ? 'atas' : ''}`}><span>{m.name}</span><i><b style={{ transform: `scaleX(${Math.max(p, 0.8) / 100})`, background: m.color }} /></i><em>{Math.round(p)}%</em></div>
      })}
    </div>
  )
}

/* ---------------------------------------------------------------- riwayat */
const STRIP = [SENSORS[0], SENSORS[1], SENSORS[3]]
function Riwayat({ sim }) {
  const [n, setN] = useState(60), [at, setAt] = useState(null)
  const rows = sim.history.slice(-n), N = rows.length
  const bands = useMemo(() => {
    const out = []
    rows.forEach((r, i) => { const l = out.at(-1); if (l && l.label === r.label) l.b = i + 1; else out.push({ label: r.label, a: i, b: i + 1 }) })
    return out
  }, [sim.history, n])
  const i = at == null ? null : Math.min(N - 1, at)
  const r = i == null ? rows.at(-1) : rows[i]
  const move = (e) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(N - 1, Math.round(((e.clientX - b.left) / b.width) * (N - 1))))) }
  return (
    <div className="d-panel d-riwayat">
      <header><h4>Riwayat sensor <span>{i == null ? 'terbaru' : ''} {jam(r.at)}, {LABELS[r.label].name}</span></h4>
        <div className="segmen kecil" role="radiogroup" aria-label="Jumlah bacaan">{[30, 60, 100].map((k) => <button key={k} role="radio" aria-checked={n === k} onClick={() => setN(k)}>{k}</button>)}</div>
      </header>
      <div className="d-strip-wrap" onPointerMove={move} onPointerLeave={() => setAt(null)}>
        {STRIP.map((s) => {
          const ys = rows.map((x) => x.sensors[s.key]), lo = Math.min(...ys, s.ideal[0]), hi = Math.max(...ys, s.ideal[1]), pad = (hi - lo) * 0.12
          const y = (v) => 100 - ((v - lo + pad) / (hi - lo + pad * 2)) * 100
          return (
            <div className="d-strip" key={s.key}>
              <div className="d-strip-k"><span>{s.name}</span><b>{koma(r.sensors[s.key], s.dec)}<small>{s.unit}</small></b></div>
              <div className="d-strip-g">
                <svg viewBox={`0 0 ${N - 1} 100`} preserveAspectRatio="none" aria-hidden="true">
                  {bands.map((b) => <rect key={b.a} x={b.a - 0.5} width={b.b - b.a} y="0" height="100" fill={LABELS[b.label].color} opacity={b.label === 'Optimal' ? 0 : 0.09} />)}
                  <line x1="0" x2={N - 1} y1={y(s.ideal[0])} y2={y(s.ideal[0])} className="ideal" /><line x1="0" x2={N - 1} y1={y(s.ideal[1])} y2={y(s.ideal[1])} className="ideal" />
                  <polyline points={ys.map((v, k) => `${k},${y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
                </svg>
                {i != null && <><i className="d-garis" style={{ left: `${(i / (N - 1)) * 100}%` }} /><i className="d-titik" style={{ left: `${(i / (N - 1)) * 100}%`, top: `${y(ys[i])}%`, background: s.color }} /></>}
              </div>
            </div>
          )
        })}
      </div>
      <footer><span>{jam(rows[0].at)}</span><span>Garis putus-putus: batas ideal. Latar berwarna: label selain Optimal.</span><span>{jam(rows.at(-1).at)}</span></footer>
    </div>
  )
}

function Kejadian({ sim }) {
  return (
    <div className="d-panel d-kejadian">
      <header><h4>Riwayat aktuator</h4></header>
      {sim.events.length === 0 ? <p>Belum ada perubahan. Ganti kondisi kandang untuk memulai.</p> : (
        <ol>{sim.events.slice(0, 5).map((e) => (
          <li key={e.id} style={{ '--tone': e.manual ? '#7c8a9b' : LABELS[e.to].color }}><b>{e.manual ? 'Kontrol manual' : `${LABELS[e.from].name} ke ${LABELS[e.to].name}`}</b><time>{jam(e.at)}</time><span>{e.action}</span></li>
        ))}</ol>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ tanya */
const SARAN = {
  Optimal: 'Pertahankan ventilasi seperti sekarang dan pastikan air minum tetap terisi.',
  Heat_Stress: 'Pastikan kipas berputar, tambah air minum segar, dan kurangi kepadatan di bagian kandang yang panas.',
  Cold_Risk: 'Tutup celah angin, hangatkan kandang, dan cek anak ayam lebih dulu karena mereka paling cepat kedinginan.',
  Bahaya_Anomali: 'Periksa kandang sekarang. Buka ventilasi, cek alas yang basah, dan pastikan ayam masih bergerak.',
}
const TANYA = [
  ['Kenapa statusnya begini?', (s) => {
    const r = s.reading, x = r.sensors, off = SENSORS.filter((k) => x[k.key] < k.ideal[0] || x[k.key] > k.ideal[1])
    return `Model membaca ${LABELS[r.label].name} dengan keyakinan ${Math.round(r.confidence * 100)}%. ` + (off.length ? `Yang di luar rentang ideal: ${off.map((k) => `${k.name.toLowerCase()} ${koma(x[k.key], k.dec)} ${k.unit}`).join(', ')}.` : `Suhu ${koma(x.temperature_c, 1)} °C, kelembapan ${Math.round(x.humidity_pct)}%, dan gerak ayam masih di rentang ideal.`)
  }],
  ['Apa yang harus saya lakukan?', (s) => SARAN[s.reading.label]],
  ['Bagaimana tren suhunya?', (s) => {
    const h = s.history.slice(-30).map((r) => r.sensors.temperature_c), d = h.at(-1) - h[0]
    return `Dalam ${h.length} bacaan terakhir suhu ${Math.abs(d) < 0.6 ? 'cenderung stabil' : d > 0 ? `naik ${koma(d, 1)} °C` : `turun ${koma(-d, 1)} °C`}, dari ${koma(h[0], 1)} ke ${koma(h.at(-1), 1)} °C.`
  }],
]
function Tanya({ sim }) {
  const [chat, setChat] = useState(null)
  return (
    <div className="d-panel d-tanya">
      <header><h4>Tanya Kukuru</h4></header>
      <div className="d-obrolan" aria-live="polite">
        {chat ? <div key={chat.id}><p className="saya">{chat.q}</p><p className="kukuru">{chat.a.split(' ').map((w, i) => <span key={i} style={{ '--i': i }}>{w} </span>)}</p></div>
          : <p className="kosong">Pilih pertanyaan. Jawabannya mengikuti kondisi kandang saat ini.</p>}
      </div>
      <div className="d-pilihan">{TANYA.map(([q, f]) => <button key={q} onClick={() => setChat({ q, a: f(sim), id: Date.now() })}>{q}</button>)}</div>
      <small>Jawaban demo disusun dari data simulasi. Di aplikasi aslinya, Gemini yang menjawab.</small>
    </div>
  )
}

export default function Dashboard() {
  const sim = useSim()
  if (!sim.reading) return null
  return (
    <section id="dashboard" className="dash" data-tone="terang">
      <div className="dash-kepala">
        <Judul lines={['Kandang yang sama,', 'dilihat dari kursi.']} />
        <p>Ini demo dashboard Kukuru. Datanya datang dari kandang simulasi yang baru kamu tinggalkan, dan prediksinya dihitung model Random Forest proyek ini langsung di browser.</p>
      </div>
      <div className="d-bingkai">
        <Sisi sim={sim} />
        <div className="d-isi">
          <div className="d-atas">
            <div><span>Monitor kandang</span><h3>Kandang <b>A1</b></h3></div>
            <div className="d-jam"><span>Pembaruan terakhir</span><time>{jam(sim.reading.at)}</time></div>
          </div>
          <p className="d-info"><b>Data simulasi</b>{sim.profile === 'cycle' ? `Siklus menuju ${LABELS[cycleTarget()].name}` : 'Diperbarui tiap 2 detik, seperti alat aslinya'}</p>
          <Status sim={sim} />
          <div className="d-kartu-kartu">{SENSORS.map((s) => <Kartu key={s.key} s={s} sim={sim} />)}</div>
          <div className="d-baris a"><Kamera sim={sim} /><div className="d-tumpuk"><Kontrol sim={sim} /><Peluang sim={sim} /></div></div>
          <Riwayat sim={sim} />
          <div className="d-baris b"><Kejadian sim={sim} /><Tanya sim={sim} /></div>
        </div>
      </div>
    </section>
  )
}
