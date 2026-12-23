import { MODEL } from '../sim/model.js'
import { useReveal } from '../ui/hooks.js'
import { Judul } from './Cerita.jsx'

const ISI = [
  ['Bukan dokter hewan.', 'Kukuru memberi tanda awal, bukan diagnosis. Ayam yang tampak sakit tetap perlu diperiksa orang yang paham.'],
  ['Bukan penghitung ayam.', 'Kamera mengukur piksel yang berubah. Ia tidak tahu ada berapa ayam, atau ayam mana yang bergerak.'],
  ['Bukan alat ukur ppm.', 'Indeks gas memakai skala 0 sampai 1000 dari sensor MQ-135. Angkanya untuk membandingkan, bukan kadar amonia terkalibrasi.'],
  ['Belum lulus uji lapangan.', `Model demo ini dilatih dari ${MODEL.rows} baris data sintetis. Akurasi ${Math.round(MODEL.accuracy * 100)}% berlaku untuk data uji sintetis itu, belum untuk kandang nyata.`],
]
function Baris({ a, b }) {
  const ref = useReveal('0px 0px -12% 0px')
  return <li ref={ref}><h3>{a}</h3><p>{b}</p></li>
}
export default function Batas() {
  return (
    <section className="batas" data-tone="terang">
      <Judul lines={['Yang tidak', 'kami janjikan.']} />
      <ul>{ISI.map(([a, b]) => <Baris key={a} a={a} b={b} />)}</ul>
    </section>
  )
}
