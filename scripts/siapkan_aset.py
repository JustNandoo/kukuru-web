"""Ambil aset landing page dari repo Kukuru: logo vektor, model Random Forest, foto, video.

Jalankan dari root proyek: .venv/bin/python landing/scripts/siapkan_aset.py
"""
import json, re, shutil
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "landing"

# --- logo: poligon dari aplikasi Flutter menjadi path SVG
src = (ROOT / "flutter_app/lib/brand/logo_data.dart").read_text()
def rings_to_d(rings):
    return "".join("M" + "L".join(f"{r[i]:g} {r[i+1]:g}" for i in range(0, len(r), 2)) + "Z" for r in rings)
logo = {}
for name, body in re.findall(r"const (\w+) = [^\[]*(\[.*?\]);", src, re.S):
    data = json.loads(re.sub(r",\s*\]", "]", re.sub(r"//.*", "", body)))
    logo[name] = rings_to_d(data) if name == "hen" else [rings_to_d(x) for x in data]
(OUT / "src/data/logo.json").write_text(json.dumps(logo, separators=(",", ":")))

# --- model: 100 pohon asli, urutan fitur dan kelas mengikuti bundle
b = joblib.load(ROOT / "ml/artifacts/kukuru_model_bootstrap.joblib")
m, trees = b["model"], []
for e in m.estimators_:
    t = e.tree_
    v = t.value[:, 0, :]
    v = v / v.sum(axis=1, keepdims=True)
    nodes = []
    for i in range(t.node_count):
        if t.children_left[i] < 0:
            nodes.append([round(float(x), 4) for x in v[i]] if v[i].max() < 1 else int(v[i].argmax()))
        else:
            nodes.append([int(t.feature[i]), float(t.threshold[i]), int(t.children_left[i]), int(t.children_right[i])])
    trees.append([[n if isinstance(n, int) else n for n in nodes], [i for i in range(t.node_count) if t.children_left[i] < 0]])
json.dump({"features": b["features"], "classes": list(m.classes_), "rows": b["rows"], "accuracy": b["accuracy"],
           "trained_on": b["trained_on"], "trees": trees}, open(OUT / "src/data/model.json", "w"), separators=(",", ":"))
rng = np.random.default_rng(1)
X = pd.DataFrame(np.round(rng.uniform([18, 40, 5, 0, 0], [38, 92, 95, 900, 60], (300, 5)), 2), columns=b["features"])
json.dump({"x": X.values.tolist(), "p": m.predict_proba(X).round(5).tolist()}, open(OUT / "scripts/uji_model.json", "w"))

# --- gambar
img = OUT / "public/img"
Image.open(ROOT / "assets/kukuru_logo.png").resize((820, 454), Image.LANCZOS).save(img / "logo.webp", quality=92)
Image.open(ROOT / "assets/favicon.png").save(img / "favicon.png")
for n in ("tiara", "dedy", "yulianto", "acaryanandana"):
    im = Image.open(ROOT / f"output/kartu-tim-kukuru/{n}.png").convert("RGBA")
    a = im.getchannel("A").point(lambda p: 255 if p > 200 else 0)
    im = im.crop(a.getbbox()); print(n, im.size)
    im.resize((640, round(640 * im.height / im.width)), Image.LANCZOS).save(img / f"tim-{n}.webp", quality=88)
Image.open(ROOT / "output/instagram-equa/06-penutup.png").convert("RGB").crop((0, 545, 1080, 1185)).save(img / "equa.webp", quality=88)
shutil.copy(ROOT / "output/rekaman/kukuru-kamera-10-detik.mp4", OUT / "public/video/kandang.mp4")
