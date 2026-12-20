#!/usr/bin/env python3
"""
Bake the relief of the Worldview landing (src/worldview/lidar.ts) from the owner's 3/4 portrait.

The landing draws the portrait as a point cloud lit by the pointer, so it needs a height and a
surface normal for every point. Both come from one photograph:

  * MediaPipe's face landmarker gives 478 face points with depth. A thin-plate spline through the
    visible ones (a z-buffer of the face mesh decides which are visible) is the face.
  * MediaPipe's multi-class selfie segmenter splits hair, face skin, body skin, clothes and
    accessories (the sunglasses). Head (hair, face, ears, glasses) and body (neck, T-shirt) are
    each "inflated": -lap(u) = 1 inside, u = 0 on the background, h = 2 sqrt(u), which turns a
    disc into a hemisphere. The neck carries on behind the head (free boundary there); the jaw is
    an occluding edge.
  * The face is merged into the head in the gradient domain (a least-squares surface that follows
    the face's slopes inside the face and the dome's elsewhere), so there is no step at the hairline
    or the jaw. The lenses are smoothed and set a little proud of the eyes, so they catch a glint;
    the hair gets a fine relief from the photograph's own texture.

Writes, into MAPS_DIR (public/media/worldview/):
  face-geometry.png   half size, R height (1..255 inside the subject, 0 outside), G normal x,
                      B normal y (world axes: x right, y up, z toward the viewer; z = sqrt(1 - x^2 - y^2))
  face-surface.png    half size, R albedo, G gloss, B ambient occlusion
  portrait-night.webp the photograph cut out of its wall and graded cool for the dark page: the
                      landing's poster, and its still under reduced motion or without WebGL 2
and the anchors that frame the face (src/worldview/face.json) into ANCHORS_JSON.

Requirements (offline, once): python3 with mediapipe, scipy, pillow; libEGL; the models
  https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task
  https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite
Usage: bake-face.py PHOTO MODELS_DIR MAPS_DIR ANCHORS_JSON
  python3 scripts/bake-face.py scripts/face/portrait-angle.jpg MODELS public/media/worldview src/worldview/face.json
"""
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi, sparse
from scipy.sparse.linalg import spsolve
from scipy.interpolate import RBFInterpolator

photo, models, out, anchors_path = sys.argv[1:5]
rgb8 = np.asarray(Image.open(photo).convert('RGB'))
H, W = rgb8.shape[:2]
rgb = rgb8.astype(np.float32) / 255


# ── 1. Landmarks and segments ──
def detect():
    import mediapipe as mp
    from mediapipe.tasks import python as mpt
    from mediapipe.tasks.python import vision
    img = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb8))
    fl = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
        base_options=mpt.BaseOptions(model_asset_path=f'{models}/face_landmarker.task'), num_faces=1))
    lm = np.array([[p.x, p.y, p.z] for p in fl.detect(img).face_landmarks[0]])
    fl.close()
    sg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
        base_options=mpt.BaseOptions(model_asset_path=f'{models}/selfie_multiclass_256x256.tflite'), output_confidence_masks=True))
    conf = np.stack([c.numpy_view().reshape(H, W) for c in sg.segment(img).confidence_masks], -1)
    sg.close()
    tris = []
    E = vision.FaceLandmarksConnections.FACE_LANDMARKS_TESSELATION
    for k in range(0, len(E) - 2, 3):
        a, b, c = E[k], E[k + 1], E[k + 2]
        if a.end == b.start and b.end == c.start and c.end == a.start:
            tris.append((a.start, b.start, c.start))
    return lm, conf.astype(np.float32), np.array(tris)

lm, conf, tris = detect()
P = np.c_[lm[:, 0] * W, lm[:, 1] * H, -lm[:, 2] * W]  # x, y (px), height toward the viewer (px)
bg, hair, bskin, fskin, cloth, acc = [conf[..., k] for k in range(6)]


# ── 2. The face: z-buffer of the mesh (what is visible), then a smooth surface through it ──
zbuf = np.full((H, W), -np.inf, np.float32)
for t in tris:
    p = P[t]
    x0, y0 = np.maximum(np.floor(p[:, :2].min(0)).astype(int), 0)
    x1, y1 = np.minimum(np.ceil(p[:, :2].max(0)).astype(int), [W - 1, H - 1])
    if x1 < x0 or y1 < y0:
        continue
    ys, xs = np.mgrid[y0:y1 + 1, x0:x1 + 1] + 0.5
    (ax, ay, az), (bx, by, bz), (cx, cy, cz) = p
    d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-9:
        continue
    l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / d
    l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / d
    l3 = 1 - l1 - l2
    z = l1 * az + l2 * bz + l3 * cz
    sub = zbuf[y0:y1 + 1, x0:x1 + 1]
    upd = (l1 >= -1e-4) & (l2 >= -1e-4) & (l3 >= -1e-4) & (z > sub)
    sub[upd] = z[upd]
xi = np.clip(P[:, 0].astype(int), 0, W - 1); yi = np.clip(P[:, 1].astype(int), 0, H - 1)
visible = P[:, 2] >= np.where(np.isfinite(zbuf[yi, xi]), zbuf[yi, xi], -1e9) - 4
tps = RBFInterpolator(P[visible, :2], P[visible, 2], kernel='thin_plate_spline', smoothing=20)
meshm = np.isfinite(zbuf)
yy, xx = np.nonzero(meshm)
face_h = np.zeros((H, W), np.float32)
face_h[yy, xx] = tps(np.c_[xx + 0.5, yy + 0.5])


# ── 3. Domes and the merged surface ──
def laplace_system(region, free):
    """5-point Laplacian on `region`; neighbours outside it are h = 0, except where `free` is set
    and outside the picture (no term: a free edge)."""
    h, w = region.shape
    idx = -np.ones((h, w), np.int64); n = int(region.sum()); idx[region] = np.arange(n)
    ys, xs = np.nonzero(region)
    diag = np.zeros(n); rows, cols, links = [], [], []
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        yy, xx = ys + dy, xs + dx
        inimg = (yy >= 0) & (yy < h) & (xx >= 0) & (xx < w)
        fr = np.zeros_like(inimg); fr[inimg] = free[yy[inimg], xx[inimg]] & ~region[yy[inimg], xx[inimg]]
        use = inimg & ~fr
        diag[use] += 1
        inr = use.copy(); inr[use] = region[yy[use], xx[use]]
        rows.append(idx[ys[inr], xs[inr]]); cols.append(idx[yy[inr], xx[inr]])
        links.append((dy, dx, use))
    A = sparse.csr_matrix((np.concatenate([diag] + [-np.ones(len(r)) for r in rows]),
                           (np.concatenate([np.arange(n)] + rows), np.concatenate([np.arange(n)] + cols))), shape=(n, n)).tocsc()
    return A, ys, xs, links

def dome(region, free):
    A, ys, xs, _ = laplace_system(region, free)
    u = spsolve(A, np.ones(A.shape[0]))
    o = np.zeros(region.shape, np.float32); o[ys, xs] = 2 * np.sqrt(np.maximum(u, 0))
    return o

def follow(region, gx, gy, free):
    """Least-squares surface whose forward differences follow (gx, gy) inside `region`."""
    A, ys, xs, links = laplace_system(region, free)
    rhs = np.zeros(A.shape[0])
    for dy, dx, use in links:
        # wanted: h(q) - h(p) = g(p -> q); a forward difference is stored at the lower pixel
        if dx == 1: g = gx[ys, xs]
        elif dx == -1: g = -gx[ys, np.maximum(xs - 1, 0)]
        elif dy == 1: g = gy[ys, xs]
        else: g = -gy[np.maximum(ys - 1, 0), xs]
        rhs[use] -= g[use]
    o = np.zeros(region.shape, np.float32); o[ys, xs] = spsolve(A, rhs)
    return o

subject = (1 - bg) > 0.5
head = ((hair + fskin + acc) > 0.5) & subject
body = ((bskin + cloth) > 0.5) & subject & ~head
none = np.zeros_like(head)
dome_head = dome(head, none)          # the jaw is an occluding edge
dome_body = dome(body, head)          # the neck carries on behind the head
face = ndi.binary_erosion(meshm & ((fskin + acc) > 0.5) & head, iterations=2)

def fwd(a):
    gx = np.zeros_like(a); gy = np.zeros_like(a)
    gx[:, :-1] = a[:, 1:] - a[:, :-1]; gy[:-1, :] = a[1:, :] - a[:-1, :]
    return gx, gy
fgx, fgy = fwd(face_h); dgx, dgy = fwd(dome_head)
gx = np.where(face & np.roll(face, -1, 1), fgx, dgx)
gy = np.where(face & np.roll(face, -1, 0), fgy, dgy)
height = np.where(head, follow(head, gx, gy, none), np.where(body, dome_body, 0)).astype(np.float32)

def nblur(a, m, s):
    num = ndi.gaussian_filter(a * m, s); den = ndi.gaussian_filter(m.astype(np.float32), s)
    return np.where(den > 1e-4, num / np.maximum(den, 1e-4), 0)

lens = (acc > 0.5) & head & ndi.binary_dilation(meshm, iterations=6)
height = np.where(lens, nblur(height, lens, 12) + 12, height)
lum = (0.2126 * rgb[..., 0] ** 2.2 + 0.7152 * rgb[..., 1] ** 2.2 + 0.0722 * rgb[..., 2] ** 2.2) ** (1 / 2.2)
height += np.where(hair > 0.5, (lum - ndi.gaussian_filter(lum, 5)) * 40, 0)


# ── 4. Normals (per region: nothing is smoothed across the jaw or the silhouette) ──
def normals(h, m, s=2.0):
    hs = nblur(h, m, s)
    gx = np.zeros_like(hs); gy = np.zeros_like(hs)
    gx[:, 1:-1] = (hs[:, 2:] - hs[:, :-2]) / 2; gy[1:-1, :] = (hs[2:, :] - hs[:-2, :]) / 2
    n = np.dstack([-gx, gy, np.ones_like(hs)])  # world axes: y up
    return n / np.linalg.norm(n, axis=2, keepdims=True)
nrm = np.where(head[..., None], normals(height, head), normals(height, body))
nrm[~subject] = (0, 0, 1)


# ── 5. Surface: albedo (equalised + local contrast, so dark skin and hair still read), gloss, occlusion ──
cdf = np.sort(lum[subject]); eq = np.searchsorted(cdf, lum) / len(cdf)
mu = nblur(lum, subject, 16); sd = np.sqrt(nblur((lum - mu) ** 2, subject, 16))
local = 1 / (1 + np.exp(-1.6 * (lum - mu) / (sd + 0.04)))
albedo = np.clip(0.55 * eq + 0.45 * local, 0, 1)
gloss = np.clip(0.45 * (fskin + bskin) + 0.25 * hair + 0.12 * cloth + 1.0 * acc, 0, 1)
occl = np.clip(1 - np.maximum(nblur(height, subject, 14) - height, 0) / 40, 0.35, 1)


# ── 6. Export at half size (coverage-weighted, so the silhouette keeps its line) ──
w2, h2 = W // 2, H // 2
cov = subject.reshape(h2, 2, w2, 2).mean((1, 3))
def down(a):
    a = (a * subject[..., None] if a.ndim == 3 else a * subject)
    s = a.reshape(h2, 2, w2, 2, *a.shape[2:]).sum((1, 3))
    c = np.maximum(cov * 4, 1e-6)
    return s / (c[..., None] if s.ndim == 3 else c)
inside = cov >= 0.5
hh = down(height); nn = down(nrm); nn /= np.maximum(np.linalg.norm(nn, axis=2, keepdims=True), 1e-6)
lo, hi = float(hh[inside].min()), float(hh[inside].max())
geo = np.zeros((h2, w2, 3), np.uint8)
geo[..., 0] = np.where(inside, 1 + np.round((hh - lo) / (hi - lo) * 254), 0)
geo[..., 1] = np.where(inside, np.round((nn[..., 0] * 0.5 + 0.5) * 255), 128)
geo[..., 2] = np.where(inside, np.round((nn[..., 1] * 0.5 + 0.5) * 255), 128)
srf = np.zeros((h2, w2, 3), np.uint8)
for k, a in enumerate((albedo, gloss, occl)):
    srf[..., k] = np.where(inside, np.round(np.clip(down(a), 0, 1) * 255), 0)
Image.fromarray(geo).save(f'{out}/face-geometry.png', optimize=True)
Image.fromarray(srf).save(f'{out}/face-surface.png', optimize=True)

ys, xs = np.nonzero(head)
anchors = {
    'size': [W, H], 'map': [w2, h2],
    'depth': [round(lo, 1), round(hi, 1)],                       # height range, photo px
    'eyes': [round(float((lm[468, 0] + lm[473, 0]) / 2), 4), round(float((lm[468, 1] + lm[473, 1]) / 2), 4)],
    'nose': [round(float(lm[1, 0]), 4), round(float(lm[1, 1]), 4)],
    'head': [round(xs.min() / W, 4), round(ys.min() / H, 4), round(xs.max() / W, 4), round(ys.max() / H, 4)],
}
with open(anchors_path, 'w') as f:
    f.write(json.dumps(anchors) + '\n')
print(json.dumps(anchors))


# ── 7. The night still: the subject off its wall, cool and low, its cut-off bottom faded out ──
alpha = ndi.gaussian_filter(np.clip(((1 - bg) - 0.3) / 0.55, 0, 1), 1.0)
alpha *= 1 - np.clip((np.arange(H)[:, None] / H - 0.86) / 0.14, 0, 1) ** 1.5
tone = 0.05 + 0.9 * np.clip(0.6 * lum + 0.4 * albedo, 0, 1) ** 1.15
cool = np.array([0.86, 0.93, 1.04])
night = np.clip(tone[..., None] * cool * 0.82 + rgb * tone[..., None] * 0.18, 0, 1)
# The matte's soft edge still holds some of the white wall: take its colour from just inside.
core = (1 - bg) > 0.97
night = np.where((alpha > 0.002)[..., None] & ~core[..., None], np.dstack([nblur(night[..., k], core, 2.5) for k in range(3)]), night)
rgba = np.dstack([night, alpha]) * 255
Image.fromarray(np.round(rgba).astype(np.uint8), 'RGBA').save(f'{out}/portrait-night.webp', quality=82, method=6)
