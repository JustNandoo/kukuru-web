import { useEffect, useRef } from 'react'
import { reduced } from '../ui/hooks.js'
import { Judul } from './Cerita.jsx'

const TIM = [
  ['tiara', 'Tiara Vania Wijaya Putri', 'Team Leader', 868],
  ['dedy', 'Dedy Risyaldi', 'Project Manager', 915],
  ['yulianto', 'Yulianto Nur Hidayat', 'Hardware Engineer', 951],
  ['acaryanandana', 'Acaryanandana Alif Fajar', 'Software Engineer', 856],
]

export default function Tim() {
  const sec = useRef(null), cards = useRef([])
  // Kartu bergantung seperti bandul: gulir halaman memberi angin, dan kartu bisa ditarik.
  useEffect(() => {
    if (reduced()) return
    const st = TIM.map((_, i) => ({ a: 0, v: 0, drag: null, k: 26 + i * 2.6 }))
    let id, last = performance.now(), sy = scrollY, on = false
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !on) st.forEach((s, i) => { s.v += (i % 2 ? 1 : -1) * 0.5 }); on = e.isIntersecting })
    io.observe(sec.current)
    const run = (t) => {
      id = requestAnimationFrame(run)
      const dt = Math.min(0.033, (t - last) / 1000); last = t
      const wind = scrollY - sy; sy = scrollY
      if (!on) return
      st.forEach((s, i) => {
        if (s.drag != null) { const v = (s.drag - s.a) * 14; s.a += v * dt; s.v = v }
        else {
          s.v += (-s.k * Math.sin(s.a) - s.v * 1.5 + Math.max(-40, Math.min(40, wind)) * 0.085 * (i % 2 ? 1 : -1)) * dt
          s.a = Math.max(-0.7, Math.min(0.7, s.a + s.v * dt))
        }
        cards.current[i].style.transform = `rotate(${s.a}rad)`
      })
    }
    id = requestAnimationFrame(run)
    const off = cards.current.map((el, i) => {
      const s = st[i]
      const angle = (e) => { const b = el.parentElement.getBoundingClientRect(); return Math.max(-0.65, Math.min(0.65, -Math.atan2(e.clientX - (b.left + b.width / 2), Math.max(120, e.clientY - b.top)))) }
      let base = 0
      const d = (e) => { if (e.pointerType === 'touch') return; base = angle(e) - s.a; s.drag = s.a; el.setPointerCapture(e.pointerId) }
      const m = (e) => { if (s.drag != null) s.drag = angle(e) - base }
      const u = () => { s.drag = null }
      const h = (e) => { if (s.drag == null) s.v += Math.max(-1.2, Math.min(1.2, -e.movementX * 0.05)) }
      el.addEventListener('pointerdown', d); el.addEventListener('pointermove', m); el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); el.addEventListener('pointerenter', h)
      return () => { el.removeEventListener('pointerdown', d); el.removeEventListener('pointermove', m); el.removeEventListener('pointerup', u); el.removeEventListener('pointercancel', u); el.removeEventListener('pointerenter', h) }
    })
    return () => { cancelAnimationFrame(id); io.disconnect(); off.forEach((f) => f()) }
  }, [])
  return (
    <section id="tim" className="tim" data-tone="gelap" ref={sec}>
      <div className="tim-kepala">
        <Judul lines={['Dirakit berempat', 'di Surabaya.']} />
        <p>Tim Kukuru dari Politeknik Elektronika Negeri Surabaya, untuk Samsung Innovation Campus Batch 8.</p>
      </div>
      <ul className="tim-kartu">
        {TIM.map(([f, n, p, h], i) => (
          <li key={f}><div className="gantung" ref={(e) => (cards.current[i] = e)}><i aria-hidden="true" /><img src={`./img/tim-${f}.webp`} width="640" height={h} alt={`${n}, ${p}`} draggable="false" loading="lazy" /></div></li>
        ))}
      </ul>
    </section>
  )
}
