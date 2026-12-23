import { useEffect, useRef, useState } from 'react'

const LINKS = [['#simulasi', 'Simulasi'], ['#dashboard', 'Dashboard'], ['#cara-kerja', 'Cara kerja'], ['#tim', 'Tim']]
const SEMPIT = '(max-width: 760px)'

export default function Nav() {
  const [hide, setHide] = useState(false)
  const [atas, setAtas] = useState(true)
  const [buka, setBuka] = useState(false)
  const tombol = useRef(null), panel = useRef(null)

  useEffect(() => {
    let last = scrollY
    const on = () => {
      const y = scrollY
      setAtas(y < 24)
      if (Math.abs(y - last) < 8) return
      setHide(y > last && y > 300)
      last = y
    }
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  // Menu terbuka: halaman diam, Esc menutup, dan menu ikut tertutup saat layar melebar.
  useEffect(() => {
    if (!buka) return
    const mq = matchMedia(SEMPIT)
    const key = (e) => {
      if (e.key === 'Escape') { setBuka(false); tombol.current.focus() }
      if (e.key !== 'Tab') return
      const f = [tombol.current, ...panel.current.querySelectorAll('a')]
      const i = f.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1
      e.preventDefault(); f[(n + f.length) % f.length].focus()
    }
    const lebar = () => { if (!mq.matches) setBuka(false) }
    window.__lenis?.stop()
    document.documentElement.classList.add('menu-buka')
    addEventListener('keydown', key); mq.addEventListener('change', lebar)
    return () => {
      window.__lenis?.start()
      document.documentElement.classList.remove('menu-buka')
      removeEventListener('keydown', key); mq.removeEventListener('change', lebar)
    }
  }, [buka])

  const pergi = (e, h) => {
    e.preventDefault()
    setBuka(false)
    // tunggu Lenis hidup lagi setelah menu ditutup
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.querySelector(h)
      if (window.__lenis) window.__lenis.scrollTo(el, { duration: 1.4, force: true })
      else el?.scrollIntoView()
      history.replaceState(null, '', h)
    }))
  }

  return (
    <>
      <header className={`nav ${hide && !buka ? 'sembunyi' : ''} ${atas ? '' : 'turun'}`}>
        <a href="#atas" className="nav-logo" aria-label="Kukuru, ke atas" onClick={(e) => pergi(e, '#atas')}><img src="./img/logo.webp" alt="Kukuru" width="108" height="60" /></a>
        <nav aria-label="Utama">{LINKS.map(([h, t]) => <a key={h} href={h}>{t}</a>)}</nav>
        <button ref={tombol} className="nav-tombol" aria-expanded={buka} aria-controls="menu" aria-label={buka ? 'Tutup menu' : 'Buka menu'} onClick={() => setBuka(!buka)}><i /><i /></button>
      </header>
      <div id="menu" ref={panel} className={`menu ${buka ? 'buka' : ''}`} inert={!buka}>
        <nav aria-label="Menu">{LINKS.map(([h, t], i) => <a key={h} href={h} style={{ '--n': i }} onClick={(e) => pergi(e, h)}><span>{t}</span></a>)}</nav>
        <p>Smart Poultry AIoT</p>
      </div>
    </>
  )
}
