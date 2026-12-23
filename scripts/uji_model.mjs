// Pastikan model di browser memberi probabilitas yang sama dengan scikit-learn: node scripts/uji_model.mjs
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
const dir = new URL('.', import.meta.url)
const tmp = new URL('./_model.mjs', dir)
writeFileSync(tmp, readFileSync(new URL('../src/sim/model.js', dir), 'utf8')
  .replace("'../data/model.json'", "'../src/data/model.json' with { type: 'json' }"))
const { predict } = await import(tmp)
rmSync(tmp)
const model = JSON.parse(readFileSync(new URL('../src/data/model.json', dir)))
const { x, p } = JSON.parse(readFileSync(new URL('./uji_model.json', dir)))
let worst = 0
x.forEach((row, i) => {
  const { probs } = predict(Object.fromEntries(model.features.map((f, k) => [f, row[k]])))
  model.classes.forEach((c, k) => { worst = Math.max(worst, Math.abs(probs[c] - p[i][k])) })
})
console.log(`${x.length} contoh, selisih terbesar ${worst.toFixed(5)}`)
if (worst > 0.001) process.exit(1)
