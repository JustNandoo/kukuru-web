import { createRoot } from 'react-dom/client'
import '@fontsource/bagel-fat-one/latin-400.css'
import '@fontsource/plus-jakarta-sans/latin-400.css'
import '@fontsource/plus-jakarta-sans/latin-500.css'
import '@fontsource/plus-jakarta-sans/latin-600.css'
import '@fontsource/plus-jakarta-sans/latin-700.css'
import 'lenis/dist/lenis.css'
import './styles/base.css'
import './styles/panggung.css'
import './styles/dashboard.css'
import './styles/bagian.css'
import { startSim } from './sim/sim.js'
import App from './App.jsx'

startSim() // bacaan pertama harus ada sebelum halaman digambar
createRoot(document.getElementById('root')).render(<App />)
