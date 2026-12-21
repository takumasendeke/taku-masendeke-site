"""
Bake the Life landing's poster (src/poster/poster.ts) from the owner's side profile.

The poster: the head in profile on cream paper, the hair turned into flat colour, nested copies of
the head shrinking into the ear (each with its face as a duotone), ENIGMATIC lettered around the
outer band and the shirt in wavy stripes. Everything is drawn live by a fragment shader; this
script measures the photograph once and writes what the shader samples:

  poster-photo.jpg   the photograph's luminance, levelled on the skin so a dark face spreads over
                     the whole ramp (the shader maps it to a duotone)
  poster-masks.png   four distance fields, in pixels of the crop:
                       R  the silhouette (hair smoothed into a clean blob), ±RANGE_P
                       G  the skin, ear, glasses and neck (shown as photograph), ±RANGE_S
                       B  the shirt (wavy stripes), ±RANGE_S
                       A  the shirt's stripe field: depth inside the silhouette plus a wobble,
                          stored as 255 − value so the alpha is never 0 (a browser that
                          premultiplies an image before WebGL sees it would lose R, G and B
                          wherever it was)
  poster-word.png    ENIGMATIC and enigmatic as distance fields, one per row (the shader letters
                     the bands with them)
  poster.json        the crop, the centre of the nesting (the ear), its ratio K, the head's outline
                     as a radius per angle around the ear (the nested heads are copies of it,
                     scaled about the ear), the text's arc and its arc-length table, the word rows

Segmentation: MediaPipe's multi-class selfie segmenter (hair, body skin, face skin, clothes,
others: the glasses). The nesting centre is the ear, set by hand below (CENTRE): MediaPipe's face
landmarker does not find a face in a true profile.

Requirements (offline, once): python3 with mediapipe, scipy, pillow, fonttools; the segmenter
  https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite
and a static instance of Fraunces (SIL OFL) at opsz 144, wght 900, SOFT 100, WONK 1, made from
@fontsource-variable/fraunces's latin "full" file with fontTools' instancer:
  fonttools varLib.instancer fraunces-latin-full-normal.woff2 opsz=144 wght=900 SOFT=100 WONK=1 -o fraunces-soft-black.ttf
Usage: bake-poster.py PHOTO MODELS_DIR FONT_TTF OUT_DIR CONFIG_JSON
  python3 scripts/bake-poster.py scripts/poster/profile-side.jpg MODELS fraunces-soft-black.ttf public/media/poster src/poster/poster.json
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi

photo_path, models, font_path, out, config_path = sys.argv[1:6]

CENTRE = (612.0, 382.0)  # the ear, in the photograph's pixels: the heads nest toward it
K = 0.66  # each nested head is this much smaller than the one around it
RANGE_P, RANGE_S = 64.0, 32.0  # distance-field ranges, px
BLUR = 4.5  # smooths the hair's curls into one clean edge, px
MARGIN = 56  # paper kept around the silhouette in the crop (the rings sit in it), px
NA = 720  # outline samples around the ear
WORDS = ['ENIGMATIC', 'enigmatic']
WORD_W = 1280  # width of the word atlas
RANGE_T = 6.0  # the word fields' range, atlas px

img = Image.open(photo_path).convert('RGB')
rgb = np.asarray(img, np.float32) / 255
H, W = rgb.shape[:2]

# ── Segmentation ──
import mediapipe as mp  # noqa: E402
from mediapipe.tasks import python as mpt  # noqa: E402
from mediapipe.tasks.python import vision  # noqa: E402

seg = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
    base_options=mpt.BaseOptions(model_asset_path=f'{models}/selfie_multiclass_256x256.tflite'), output_confidence_masks=True))
res = seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.asarray(img)))
conf = np.stack([np.squeeze(m.numpy_view()) for m in res.confidence_masks], -1).astype(np.float32)
bg, hair, body, face, clothes, other = (conf[..., i] for i in range(6))

# The silhouette: smoothed into one clean blob around the hair, sharp elsewhere (a smoothed face
# would fill the hollows under the nose and between the lips, and they would take the hair's
# colour).
hair_m = ndi.gaussian_filter(hair, 1.5) > 0.5
near_hair = ndi.distance_transform_edt(~hair_m) < 14
person = np.where(near_hair, ndi.gaussian_filter(1 - bg, BLUR) > 0.5, ndi.gaussian_filter(1 - bg, 1.5) > 0.5)
# Inside it every pixel is hair, skin (face, ear, glasses, neck: shown as photograph) or shirt,
# whichever the segmenter is surest of, so no sliver between two parts is left without one.
part = np.argmax(np.stack([ndi.gaussian_filter(x, 1.5) for x in (hair, face + body + other, clothes)]), 0)
skin = person & (part == 1)
shirt = person & (part == 2)
head = (ndi.gaussian_filter(hair + face + other, BLUR) > 0.5) & person  # the shape the copies take

# ── Crop: the silhouette and the paper its rings need ──
ys, xs = np.nonzero(person)
x0, x1 = max(0, xs.min() - MARGIN), min(W, xs.max() + MARGIN)
y0, y1 = max(0, ys.min() - MARGIN), H
crop = (slice(y0, y1), slice(x0, x1))
cw, ch = x1 - x0, y1 - y0
cx, cy = CENTRE[0] - x0, CENTRE[1] - y0


def sdf(mask):
    """Signed distance to the mask's edge, px: negative inside."""
    return ndi.distance_transform_edt(~mask) - ndi.distance_transform_edt(mask)


def enc(d, rng):
    return np.clip(np.round((0.5 + d / (2 * rng)) * 255), 0, 255).astype(np.uint8)


p_c, s_c, sh_c = person[crop], skin[crop], shirt[crop]
# The stripes run parallel to the outline (depth inside it), wobbled by smooth noise so they read
# as hand-drawn bands rather than offsets of the edge.
STRIPE_WOBBLE = 9.0  # px
nz = ndi.gaussian_filter(np.random.default_rng(7).normal(0, 1, p_c.shape), 28)
nz /= nz.std()
stripes = np.clip(np.round(ndi.distance_transform_edt(p_c) + STRIPE_WOBBLE * nz), 0, 254)  # the shader centres 0 in the outermost stripe
stripes[ndi.distance_transform_edt(~sh_c) > 8] = 0  # only the shirt needs it (a flat alpha packs smaller)
masks = np.stack([
    enc(sdf(p_c), RANGE_P),
    enc(sdf(s_c), RANGE_S),
    enc(sdf(sh_c), RANGE_S),
    (255 - stripes).astype(np.uint8),
], -1)
Image.fromarray(masks, 'RGBA').save(f'{out}/poster-masks.png', optimize=True)

# ── The photograph's luminance, levelled on the skin ──
lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
lo, hi = np.percentile(lum[skin], [2, 98])
lev = np.clip((lum - lo) / (hi - lo), 0, 1)[crop]
Image.fromarray(np.round(lev * 255).astype(np.uint8), 'L').save(f'{out}/poster-photo.jpg', quality=88, optimize=True, progressive=True)

# ── The head's outline around the ear: the furthest point of the head along each ray ──
ang = np.arange(NA) * 2 * np.pi / NA
rr = np.arange(0, 1400, 0.5)
R = np.zeros(NA)
hc = head[crop]
for i, a in enumerate(ang):
    px, py = cx + rr * np.cos(a), cy + rr * np.sin(a)
    ok = (px >= 0) & (px < cw - 1) & (py >= 0) & (py < ch - 1)
    hit = np.zeros_like(ok)
    hit[ok] = hc[py[ok].astype(int), px[ok].astype(int)]
    idx = np.nonzero(hit)[0]
    R[i] = rr[idx.max()] if len(idx) else 1.0
R = np.exp(ndi.gaussian_filter1d(np.log(R), 0.05 * NA / (2 * np.pi), mode='wrap'))  # rounded, so the copies are clean blobs

crown, chin = ys.min() - y0, None
# chin: the lowest point of the face skin in front of the ear
fy, fx = np.nonzero(face[crop] > 0.5)
chin = float(fy[fx > cx].max())
head_h = chin - crown

# ── ENIGMATIC's arc: the longest run of hair along the middle of the outer band ──
mid_r = R * (1 + K) / 2
mx = np.clip(cx + mid_r * np.cos(ang), 0, cw - 1).astype(int)
my = np.clip(cy + mid_r * np.sin(ang), 0, ch - 1).astype(int)
hairy = p_c[my, mx] & ~s_c[my, mx] & ~sh_c[my, mx]
best, cur = (0, 0), None
for i in range(2 * NA):
    if hairy[i % NA]:
        cur = i if cur is None else cur
        if i - cur > best[1] - best[0]:
            best = (cur, i)
    else:
        cur = None
a0 = ang[best[0] % NA]
a1 = a0 + (best[1] - best[0]) * 2 * np.pi / NA
pad = 0.06 * (a1 - a0)
a0, a1 = a0 + pad, a1 - pad
# arc length along the outline over the arc, so letters keep their widths where the head is wider
ta = np.linspace(a0, a1, 256)
ra = np.interp(np.mod(ta, 2 * np.pi), np.r_[ang, 2 * np.pi], np.r_[R, R[0]])
ox, oy = ra * np.cos(ta), ra * np.sin(ta)
cum = np.r_[0, np.cumsum(np.hypot(np.diff(ox), np.diff(oy)))]
arc = cum / cum[-1]

# ── The words, as distance fields ──
font = ImageFont.truetype(font_path, 512)
rows, rects, y = [], [], 0
for word in WORDS:
    bb = font.getbbox(word)
    pad_px = int(RANGE_T * 4) + 8
    hi_im = Image.new('L', (bb[2] - bb[0] + 2 * pad_px, bb[3] - bb[1] + 2 * pad_px), 0)
    ImageDraw.Draw(hi_im).text((pad_px - bb[0], pad_px - bb[1]), word, font=font, fill=255)
    m = np.asarray(hi_im) > 127
    d = sdf(m)  # in high-res px
    scale = (WORD_W - 2) / m.shape[1]
    d_small = Image.fromarray(d.astype(np.float32), 'F').resize((WORD_W - 2, max(1, round(m.shape[0] * scale))), Image.BILINEAR)
    field = np.asarray(d_small) * scale  # atlas px
    rows.append(np.clip(np.round((0.5 - field / (2 * RANGE_T)) * 255), 0, 255).astype(np.uint8))
    # the letters' own box inside the row (without the field's padding), in atlas px
    inset = pad_px * scale
    rects.append([1 + inset, y + inset, field.shape[1] - 2 * inset, field.shape[0] - 2 * inset])
    y += field.shape[0] + 2
atlas = np.zeros((y, WORD_W), np.uint8)
yy = 0
for r in rows:
    atlas[yy:yy + r.shape[0], 1:1 + r.shape[1]] = r
    yy += r.shape[0] + 2
Image.fromarray(atlas, 'L').save(f'{out}/poster-word.png', optimize=True)

cfg = {
    '_about': 'Written by scripts/bake-poster.py: the Life poster\'s geometry. Pixels of the crop of scripts/poster/profile-side.jpg.',
    'size': [int(cw), int(ch)],
    'crop': [int(x0), int(y0)],
    'centre': [round(cx, 1), round(cy, 1)],
    'k': K,
    'crown': round(float(crown), 1),
    'chin': round(chin, 1),
    'headH': round(float(head_h), 1),
    'range': {'person': RANGE_P, 'skin': RANGE_S, 'word': RANGE_T},
    'outline': [round(float(r), 2) for r in R],
    'arc': {'from': round(float(a0), 4), 'to': round(float(a1), 4), 'length': [round(float(v), 4) for v in arc]},
    'words': {'size': [WORD_W, int(y)], 'rects': [[round(v, 1) for v in r] for r in rects]},
}
with open(config_path, 'w') as f:
    json.dump(cfg, f, separators=(',', ':'))
    f.write('\n')
print('crop', cw, ch, 'centre', round(cx, 1), round(cy, 1), 'head', round(float(head_h), 1), 'arc', round(float(a0), 3), round(float(a1), 3))
