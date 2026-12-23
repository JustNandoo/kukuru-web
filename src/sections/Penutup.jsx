import Logo from '../ui/Logo.jsx'
import { useReveal } from '../ui/hooks.js'
import { Judul } from './Cerita.jsx'

export default function Penutup() {
  const ref = useReveal()
  return (
    <footer className="penutup" data-tone="gelap">
      <div className="equa"><img src="./img/equa.webp" width="1080" height="640" alt="EQUA, maskot rajut berbentuk timbangan, dikelilingi ayam dan anak ayam saat matahari terbenam" loading="lazy" /></div>
      <div className="penutup-teks">
        <Judul lines={['Kandang seimbang,', 'ayam tenang.']} />
        <p>EQUA, si timbangan, menemani Kukuru menjaga dua kantongnya tetap rata: satu panas, satu dingin.</p>
        <a className="tombol" href="#simulasi">Kembali ke kandang</a>
      </div>
      <div className="penutup-bawah" ref={ref}>
        <Logo className="gambar" />
        <p>Kukuru, Smart Poultry AIoT<br />Politeknik Elektronika Negeri Surabaya<br />Samsung Innovation Campus Batch 8, 2026</p>
      </div>
    </footer>
  )
}
