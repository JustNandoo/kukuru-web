// Pengukuran gerak seperti backend/motion.py: gambar dikecilkan, dijadikan abu-abu, dihaluskan, lalu dibandingkan antarbingkai.
const W = 160, H = 90, THRESHOLD = 20

export function createMotionDiff() {
  const small = document.createElement('canvas'); small.width = W; small.height = H
  const sx = small.getContext('2d', { willReadFrequently: true })
  const mask = document.createElement('canvas'); mask.width = W; mask.height = H
  const mx = mask.getContext('2d'), img = mx.createImageData(W, H)
  let prev = null
  const heat = new Float32Array(W * H)
  return {
    pct: 0,
    reset() { prev = null; heat.fill(0) },
    /** Ambil potongan sumber, hitung piksel berubah, gambar area sian ke ctx. */
    step(source, x, y, w, h) {
      sx.drawImage(source, x, y, w, h, 0, 0, W, H)
      const d = sx.getImageData(0, 0, W, H).data, g = new Float32Array(W * H)
      for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114
      let n = 0
      if (prev) for (let i = 0; i < g.length; i++) {
        const hit = Math.abs(g[i] - prev[i]) > THRESHOLD
        if (hit) n++
        heat[i] = hit ? 1 : heat[i] * 0.6
      }
      prev = g
      this.pct += ((n / g.length) * 100 - this.pct) * 0.12
    },
    paint(ctx, cw, ch) {
      for (let i = 0; i < heat.length; i++) { img.data[i * 4] = 0; img.data[i * 4 + 1] = 190; img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = heat[i] > 0.12 ? heat[i] * 135 : 0 }
      mx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(mask, 0, 0, cw, ch)
      ctx.imageSmoothingEnabled = true
    },
  }
}
