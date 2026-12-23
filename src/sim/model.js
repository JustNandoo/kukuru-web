// Random Forest asli Kukuru (ml/artifacts/kukuru_model_bootstrap.joblib), dijalankan di browser.
import raw from '../data/model.json'

export const MODEL = { rows: raw.rows, accuracy: raw.accuracy, trainedOn: raw.trained_on, trees: raw.trees.length }
const { features, classes } = raw
const forest = raw.trees.map(([nodes, leaves]) => ({ nodes, leaf: new Set(leaves) }))

export function predict(sensors) {
  const x = features.map((f) => sensors[f])
  const sum = classes.map(() => 0)
  const votes = forest.map(({ nodes, leaf }) => {
    let i = 0
    while (!leaf.has(i)) {
      const [f, threshold, left, right] = nodes[i]
      i = Math.fround(x[f]) <= threshold ? left : right
    }
    const v = nodes[i]
    if (typeof v === 'number') { sum[v] += 1; return classes[v] }
    v.forEach((p, k) => { sum[k] += p })
    return classes[v.indexOf(Math.max(...v))]
  })
  const probs = Object.fromEntries(classes.map((c, k) => [c, sum[k] / forest.length]))
  const label = classes[sum.indexOf(Math.max(...sum))]
  return { label, confidence: probs[label], probs, votes }
}
