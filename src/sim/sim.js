// Mesin simulasi. Profil, siklus, dan histeresis mengikuti backend/simulation.py dan backend/predictor.py.
import { useSyncExternalStore } from 'react'
import { predict } from './model.js'

export const PROFILES = {
  Optimal: { temperature_c: 28.2, humidity_pct: 61, light_pct: 72, gas_index: 150 },
  Heat_Stress: { temperature_c: 32.8, humidity_pct: 77, light_pct: 74, gas_index: 190 },
  Cold_Risk: { temperature_c: 23.4, humidity_pct: 56, light_pct: 22, gas_index: 120 },
  Bahaya_Anomali: { temperature_c: 35.5, humidity_pct: 84, light_pct: 58, gas_index: 720 },
}
const PROFILE_MOTION = { Optimal: 34, Heat_Stress: 12, Cold_Risk: 9, Bahaya_Anomali: 1.5 }
const AMP = { temperature_c: 0.7, humidity_pct: 2.6, light_pct: 4, gas_index: 24 }
export const BOUNDS = { temperature_c: [15, 42], humidity_pct: [20, 99], light_pct: [0, 100], gas_index: [0, 1000] }
const CYCLE = ['Optimal', 'Heat_Stress', 'Bahaya_Anomali', 'Optimal', 'Cold_Risk', 'Optimal']
const STAGE_S = 30
const TICK_MS = 2000
const HISTORY_MAX = 100

export const LABELS = {
  Optimal: { name: 'Optimal', color: '#16a34a', oled: 'OPTIMAL', desc: 'Iklim kandang nyaman. Suhu, kelembapan, dan aktivitas ayam berada di rentang normal.' },
  Heat_Stress: { name: 'Heat Stress', color: '#d97706', oled: 'HEAT STRESS', desc: 'Kandang terlalu panas atau lembap dan gerak ayam menurun. Kipas exhaust dinyalakan otomatis.' },
  Cold_Risk: { name: 'Cold Risk', color: '#2563eb', oled: 'COLD RISK', desc: 'Suhu rendah dan cahaya redup, ayam cenderung bergerombol. Hangatkan kandang secepatnya.' },
  Bahaya_Anomali: { name: 'Bahaya', color: '#dc2626', oled: 'BAHAYA!', desc: 'Gas amonia tinggi, suhu ekstrem, atau gerak hampir nol. Periksa kandang secara langsung sekarang.' },
}
export const ACTUATORS = {
  Optimal: { fan: false, buzzer: false, summary: 'Kipas mati, buzzer mati' },
  Heat_Stress: { fan: true, buzzer: false, summary: 'Kipas menyala' },
  Cold_Risk: { fan: false, buzzer: false, summary: 'Kipas mati, peringatan di layar' },
  Bahaya_Anomali: { fan: true, buzzer: true, summary: 'Buzzer dan kipas darurat menyala' },
}
export const SENSORS = [
  { key: 'temperature_c', name: 'Suhu', unit: '°C', scale: [15, 42], ideal: [26, 30], icon: 'temp', dec: 1, color: '#008ED0' },
  { key: 'humidity_pct', name: 'Kelembapan', unit: '%', scale: [20, 100], ideal: [50, 70], icon: 'hum', dec: 0, color: '#00A7DC' },
  { key: 'gas_index', name: 'Gas amonia', unit: 'idx', scale: [0, 1000], ideal: [0, 300], icon: 'gas', dec: 0, color: '#6385A9' },
  { key: 'motion_score_pct', name: 'Aktivitas', unit: '%', scale: [0, 100], ideal: [15, 60], icon: 'motion', dec: 1, color: '#0B2A55' },
]

const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v))
const phases = { temperature_c: 0.4, humidity_pct: 2.1, light_pct: 4.4, gas_index: 5.2 }
const wave = (key, i, t) => 0.65 * Math.sin(t / (7 + i * 2) + phases[key]) + 0.35 * Math.sin(t / (2.8 + i) + phases[key] / 2)

/** Nilai kontinu yang dibaca adegan 3D tiap frame. Bukan state React. */
export const live = {
  env: { ...PROFILES.Optimal },
  motion: 34, // diisi kawanan ayam (flock.js)
  fan: false,
  buzzer: false,
  tickAt: 0,
  commandAt: -1e9,
}

let state = {
  profile: 'dynamic', // cycle | dynamic | manual
  preset: 'Optimal',
  base: { ...PROFILES.Optimal },
  reading: null,
  history: [],
  events: [],
  applied: 'Optimal',
  streak: 3,
  override: null, // { fan, buzzer }
  user: false, // true setelah pengunjung memilih kondisi sendiri
}
let origin = 0
let clock = 0
let streakLabel = 'Optimal'
let streakN = 3
let lastChange = -1e9
const listeners = new Set()
const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((f) => f()) }
const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f) }
export const getSim = () => state
export const useSim = () => useSyncExternalStore(subscribe, getSim)

function target(t) {
  if (state.profile !== 'cycle') return state.base
  const step = Math.floor(t / STAGE_S) % CYCLE.length
  const a = PROFILES[CYCLE[step]], b = PROFILES[CYCLE[(step + 1) % CYCLE.length]]
  const u = Math.min((t % STAGE_S) / 20, 1), k = u * u * (3 - 2 * u)
  return Object.fromEntries(Object.keys(BOUNDS).map((key) => [key, a[key] + (b[key] - a[key]) * k]))
}
export const cycleTarget = () => CYCLE[(Math.floor((clock - origin) / STAGE_S) + 1) % CYCLE.length]

/** Dipanggil tiap frame: lingkungan bergeser halus ke target. */
export function stepEnv(dt) {
  clock += dt
  const goal = target(clock - origin)
  const k = 1 - Math.exp(-dt * 0.9)
  for (const key in goal) live.env[key] += (goal[key] - live.env[key]) * k
}

function actuators() {
  const a = state.override ?? ACTUATORS[state.applied]
  return { fan: a.fan, buzzer: a.buzzer }
}
function applyActuators() {
  const a = actuators()
  if (a.fan !== live.fan || a.buzzer !== live.buzzer) live.commandAt = performance.now()
  live.fan = a.fan
  live.buzzer = a.buzzer
}

const newEvent = (e) => ({ id: `${Date.now()}-${Math.random()}`, at: new Date(), ...e })

function read() {
  const out = {}
  Object.keys(BOUNDS).forEach((key, i) => {
    const w = state.profile === 'manual' ? 0 : AMP[key] * wave(key, i, clock)
    out[key] = Math.round(clamp(live.env[key] + w, BOUNDS[key]) * 100) / 100
  })
  out.motion_score_pct = Math.round(clamp(live.motion, [0, 100]) * 100) / 100
  return out
}

function tick() {
  const sensors = read()
  const p = predict(sensors)
  if (p.label === streakLabel) streakN += 1
  else { streakLabel = p.label; streakN = 1 }
  let { applied, events } = state
  // Label baru diterapkan setelah 3 prediksi berturut-turut dan minimal 5 detik sejak perubahan terakhir.
  if (p.label !== applied && streakN >= 3 && clock - lastChange >= 5) {
    events = [newEvent({ from: applied, to: p.label, manual: false, action: ACTUATORS[p.label].summary }), ...events].slice(0, 12)
    applied = p.label
    lastChange = clock
  }
  const streak = p.label === applied ? 3 : Math.min(streakN, 2)
  state = { ...state, applied, events, streak }
  applyActuators()
  const reading = { at: new Date(), sensors, ...p, ...actuators() }
  live.tickAt = performance.now()
  set({ reading, history: [...state.history, reading].slice(-HISTORY_MAX) })
}

/** Riwayat awal: satu siklus demo, supaya grafik tidak kosong saat halaman dibuka. */
function seed() {
  const history = []
  const now = Date.now()
  const path = ['Optimal', 'Heat_Stress', 'Optimal', 'Optimal']
  const n = 46
  for (let i = 0; i < n; i++) {
    const s = (i / n) * (path.length - 1), a = path[Math.floor(s)], b = path[Math.min(Math.floor(s) + 1, path.length - 1)]
    const u = Math.min((s % 1) / 0.7, 1), k = u * u * (3 - 2 * u)
    const sensors = {}
    Object.keys(BOUNDS).forEach((key, j) => {
      sensors[key] = PROFILES[a][key] + (PROFILES[b][key] - PROFILES[a][key]) * k + AMP[key] * wave(key, j, i * 2)
    })
    sensors.motion_score_pct = Math.max(0, PROFILE_MOTION[a] + (PROFILE_MOTION[b] - PROFILE_MOTION[a]) * k + 4 * Math.sin(i * 0.9) * Math.sin(i * 0.31))
    const p = predict(sensors)
    history.push({ at: new Date(now - (n - i) * TICK_MS), sensors, ...p, fan: ACTUATORS[p.label].fan, buzzer: ACTUATORS[p.label].buzzer })
  }
  state = { ...state, history }
}

let timer = 0
export function startSim() {
  if (timer) return
  if (!state.history.length) seed()
  tick()
  timer = setInterval(() => { if (!document.hidden) tick() }, TICK_MS)
}

export function setPreset(name) {
  set({ profile: 'dynamic', preset: name, base: { ...PROFILES[name] }, user: true })
}
// Bab cerita memakai kondisinya sendiri. Pilihan pengunjung disimpan dan dipulihkan saat kembali ke simulasi.
let kept = null
export function storyPreset(name) {
  if (state.user) kept = { profile: state.profile, preset: state.preset, base: state.base }
  if (state.user || state.preset !== name) set({ profile: 'dynamic', preset: name, base: { ...PROFILES[name] }, user: false })
}
export function resumeUser() {
  if (state.user) return
  if (kept) set({ ...kept, user: true })
  else if (state.preset !== 'Optimal') set({ profile: 'dynamic', preset: 'Optimal', base: { ...PROFILES.Optimal } })
}
export function setProfile(profile) {
  if (profile === 'cycle') origin = clock
  set({ profile, user: true, preset: profile === 'dynamic' ? state.preset : null, base: profile === 'cycle' ? state.base : { ...roundEnv() } })
}
const roundEnv = () => Object.fromEntries(Object.entries(state.base).map(([k, v]) => [k, Math.round(v * 10) / 10]))
export function setBase(key, value) {
  set({ profile: 'manual', preset: null, user: true, base: { ...state.base, [key]: value } })
}
export function setOverride(next) {
  const was = state.override
  const action = next
    ? `Kipas ${next.fan ? 'menyala' : 'mati'}, buzzer ${next.buzzer ? 'menyala' : 'mati'}`
    : 'Kembali ke kontrol otomatis'
  if (!next && !was) return
  set({ override: next, events: [newEvent({ manual: true, action }), ...state.events].slice(0, 12) })
  applyActuators()
  listeners.forEach((f) => f())
}
