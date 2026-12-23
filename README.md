# Kukuru Web

Landing page Kukuru, Smart Poultry AIoT. Isinya cerita produk, simulasi kandang 3D, dan demo dashboard.

Semua data di halaman ini simulasi di browser. Prediksinya memakai model Random Forest proyek Kukuru yang diekspor ke JSON. Halaman ini tidak terhubung ke alat.

## Menjalankan

```bash
npm install
npm run dev
```

Build produksi: `npm run build`, hasilnya di `dist/`.

## Isi

- `src/scene/` kandang, ayam, dan alat (three.js)
- `src/sim/` simulasi sensor, perilaku ayam, dan model
- `src/sections/` bagian halaman, `src/styles/` CSS
- `scripts/uji_model.mjs` membandingkan model di browser dengan scikit-learn

`scripts/siapkan_aset.py` membuat ulang aset dari repo utama Kukuru, jadi hanya jalan dari sana.
