import { useEffect, useRef, useState } from 'react'
import { stage } from '../scene/stage.js'

export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Tambahkan kelas .in sekali saat elemen masuk layar. */
export function useReveal(margin = '0px 0px -18% 0px') {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('in'); io.disconnect() } }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}
export function useOnScreen(ref, margin = '0px') {
  const [on, set] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => set(e.isIntersecting), { rootMargin: margin })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])
  return on
}
/** Jalankan fungsi tiap frame bersama adegan 3D. */
export function useStageFrame(fn, on = true) {
  const f = useRef(fn); f.current = fn
  useEffect(() => {
    if (!on) return
    const run = (dt) => f.current(dt)
    stage.onFrame.add(run)
    return () => stage.onFrame.delete(run)
  }, [on])
}
/** Bab panggung 3D: mendaftarkan pusatnya di halaman. */
export function useChapter(shot) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current, entry = { el, shot, c: 0 }
    const measure = () => {
      const top = el.getBoundingClientRect().top + window.scrollY
      entry.c = top + el.offsetHeight / 2
      stage.chapters.sort((a, b) => a.c - b.c)
    }
    stage.chapters.push(entry)
    measure()
    const ro = new ResizeObserver(measure); ro.observe(document.body)
    return () => { ro.disconnect(); stage.chapters.splice(stage.chapters.indexOf(entry), 1) }
  }, [shot])
  return ref
}
/** Angka yang bergeser halus ke nilai baru, ditulis langsung ke DOM. */
export function useTween(value, dec = 0) {
  const ref = useRef(null), cur = useRef(value)
  useEffect(() => {
    let id, t0 = performance.now()
    const from = cur.current
    const run = (t) => {
      const u = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - u, 3)
      cur.current = from + (value - from) * e
      if (ref.current) ref.current.textContent = cur.current.toFixed(dec).replace('.', ',')
      if (u < 1) id = requestAnimationFrame(run)
    }
    id = requestAnimationFrame(run)
    return () => cancelAnimationFrame(id)
  }, [value, dec])
  return ref
}
export const jam = (d) => d.toLocaleTimeString('id-ID', { hour12: false }).replaceAll('.', ':')
