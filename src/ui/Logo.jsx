import logo from '../data/logo.json'

/** Logo Kukuru dari vektor aslinya. Tiap bagian punya kelas sendiri agar bisa dianimasikan. */
export default function Logo({ className = '', title = 'Kukuru' }) {
  const all = [logo.hen, ...logo.letters]
  return (
    <svg className={`logo ${className}`} viewBox="-6 -6 1171 653" role="img" aria-label={title}>
      <g className="logo-outer" fill="#00a3ff" stroke="#00a3ff" strokeWidth="86" strokeLinejoin="round">{all.map((d, i) => <path key={i} d={d} className={i ? 'l-letter' : 'l-hen'} style={{ '--i': i }} />)}</g>
      <g className="logo-inner" fill="#062653" stroke="#062653" strokeWidth="52" strokeLinejoin="round">{all.map((d, i) => <path key={i} d={d} className={i ? 'l-letter' : 'l-hen'} style={{ '--i': i }} />)}</g>
      <path d={logo.hen} fill="#fff" className="l-hen" />
      {logo.letters.map((d, i) => <path key={i} d={d} fill="#fff" fillRule="evenodd" className="l-letter" style={{ '--i': i + 1 }} />)}
      {logo.sparks.map((d, i) => <path key={i} d={d} fill="#00a3ff" className="l-spark" style={{ '--i': i }} />)}
      {logo.waves.map((d, i) => <path key={i} d={d} fill="#00a3ff" className="l-wave" style={{ '--i': i }} />)}
    </svg>
  )
}
export const HEN_PATH = logo.hen
