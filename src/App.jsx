import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import { stage } from './scene/stage.js'
import { storyPreset, resumeUser } from './sim/sim.js'
import { reduced } from './ui/hooks.js'
import Logo from './ui/Logo.jsx'
import Nav from './sections/Nav.jsx'
import Cerita from './sections/Cerita.jsx'
import Simulasi from './sections/Simulasi.jsx'
import Dashboard from './sections/Dashboard.jsx'
import Proses from './sections/Proses.jsx'
import Batas from './sections/Batas.jsx'
import Tim from './sections/Tim.jsx'
import Penutup from './sections/Penutup.jsx'

const Stage = lazy(() => import('./scene/Stage.jsx'))
const STORY = { hero: 'Optimal', malam: 'Cold_Risk', alat: 'Optimal', kamera: 'Optimal', putusan: 'Heat_Stress' }

function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

export default function App() {
  const [webgl] = useState(hasWebGL)
  const [ready, setReady] = useState(false)
  const lenis = useRef(null)
  const stageEnd = useRef(null)

  const onReady = useCallback(async () => {
    await document.fonts.ready
    const wait = Math.max(0, 1500 - performance.now()) // beri waktu logo selesai tergambar
    setTimeout(() => {
      setReady(true)
      document.documentElement.classList.add('siap')
      setTimeout(() => { stage.loaded = true; stage.born = performance.now() }, 260)
      lenis.current?.start()
    }, wait)
  }, [])

  useEffect(() => {
    if (!webgl) { document.documentElement.classList.add('tanpa-3d'); onReady() }
    const calm = reduced()
    const l = calm ? null : new Lenis({ lerp: 0.11, anchors: true })
    lenis.current = l
    l?.stop()
    window.__lenis = l
    let id, since = 0, shown = null, applied = null
    const root = document.documentElement
    const loop = (t) => {
      l?.raf(t)
      // Panggung hanya digambar selama masih terlihat.
      stage.visible = stageEnd.current.getBoundingClientRect().bottom > 0
      root.classList.toggle('panggung-mati', !stage.visible)
      const under = document.elementsFromPoint(innerWidth / 2, 36).find((e) => e.dataset?.tone)?.dataset.tone
      const tone = under ?? (stage.dark > 0.5 || (stage.current === 'kamera' && stage.visible) ? 'gelap' : 'terang')
      if (root.dataset.tone !== tone) root.dataset.tone = tone
      const night = stage.dark > 0.5 ? 'gelap' : 'terang'
      if (root.dataset.langit !== night) root.dataset.langit = night
      // Kondisi kandang mengikuti bab, setelah pengunjung menetap sebentar di sana.
      if (stage.current !== shown) { shown = stage.current; since = t }
      if (shown !== applied && t - since > 300 && stage.visible) {
        applied = shown
        if (STORY[shown]) storyPreset(STORY[shown])
        else if (shown === 'sim') resumeUser()
      }
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(id); l?.destroy() }
  }, [webgl, onReady])

  return (
    <>
      <div className={`pemuat ${ready ? 'selesai' : ''}`} aria-hidden={ready}><Logo /></div>
      {webgl && <Suspense fallback={null}><Stage onReady={onReady} /></Suspense>}
      <Nav />
      <main>
        <div ref={stageEnd} className="panggung">
          <Cerita />
          <Simulasi />
        </div>
        <Dashboard />
        <Proses />
        <Batas />
        <Tim />
      </main>
      <Penutup />
    </>
  )
}
