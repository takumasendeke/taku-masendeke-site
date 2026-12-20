# CLAUDE.md — Takudzwa Antony Masendeke | Personal Archive & Engineering Monograph

## 1. Identity & Core Vision
- **Owner:** Takudzwa Antony Masendeke
- **Primary Title:** RF Engineer
- **Location:** Cape Town, South Africa
- **Design direction (current, chosen by the owner):**
  - **Cover:** editorial portrait hero — `src/sections/Hero.tsx`, pinned (`sticky`) while the page slides up over it. The portrait (`public/media/portrait.jpg`, 1344×756, landscape) fills the whole viewport (cover-fit, framed on the eyes via `EYES` / `uFocus`) behind a fluted frosted-glass **WebGL** shader over the entire cover (`src/components/FrostedPortrait.tsx`, raw WebGL1, no deps). A **soft clear circle** opens around the pointer while it moves (it widens when the pointer moves fast, then shrinks back); when the pointer rests (`IDLE_MS`), leaves, or a touch ends, the circle closes and the glass frosts over completely. The name is set across it in Cormorant Garamond with `mix-blend-difference`. Reference: hurma.dev "editorial portrait hero with frosted glass shader".
  - **Everything after the cover behaves like lusion.co** (behaviour and feel only — never copy their name, copy, logo or assets): a rounded sheet that slides over the cover, a statement filled in word by word on scroll (`ScrollWords`), a large tight grotesk display face, pill buttons whose label rolls on hover (`Roll`, `pill()`), a header that hides on scroll down and returns on scroll up, rounded project cards with hover zoom and a labelled cursor disc (`data-cursor="Label"` → `Cursor`), and a dark rounded closing panel.
- **Palette** (`src/index.css` `@theme`): canvas `#EDEDEA` · surface `#E2E2DE` · fg `#0E0F12` · muted `#5E6168` · faint `#8D9096` · accent `#2B3BFF` (electric blue) · night `#0B0C0F` (footer) · hairlines `rgba(14,15,18,0.1)`. Use the semantic names (`bg-canvas`, `text-fg`, `text-accent`, `border-line`…), not raw hex.
- **Blue loops** (`src/components/Loops.tsx`): one tube per section head (`SectionHead`), the Worldview header and the Skills block. The shape is the one the owner chose: it enters from the left, sweeps behind the title and throws one big loop that crosses over itself (`WIDE` route, mirrored top-to-bottom for odd sections; `PHONE` on narrow screens), Catmull-Rom through fixed fractions. Each tube is **one flat shade of the accent** set by `tone` (0 light → 1 deep; deeper further down the page: `TONE` in `Reveal.tsx`), round caps, no ball on the tip. It **never touches a photo**: the route is fitted into the free area left of (wide) or above (phone) the `[data-photo]` plates (`SettlePlate` sets the attribute). Drawn in with scroll (stroke-dash), behind the text. **No SVG filters, blurs or drop-shadows on the tubes** — they repaint on every scroll frame.
- No glassmorphism UI, backdrop-blur cards or neon gradients — the frosted glass belongs to the cover shader only.

## 2. Typography & Motion
- Display: **Inter Tight** via the `.serif` class (historic name: it is the display face, medium weight, `-0.045em`). Cover name only: **Cormorant Garamond** via `.editorial`.
- Body/UI: **DM Sans**; small labels uppercase tracked. Numbers, specs, dates and indices (`.mono`): **Apple's system face** (SF Pro via `-apple-system`; falls back to the platform UI font elsewhere), `tabular-nums`. No monospace face — the owner asked for it to go.
- Display, body and cover fonts are self-hosted via `@fontsource` (no Google Fonts request at runtime); SF Pro is never bundled (Apple's licence), only referenced as a system font.
- **Lenis** inertial scroll (`src/lib/lenis.tsx`). Overlays call `lenis.stop()`; scroll with `scrollToId()` (forced, so it works while a dossier is open).
- **motion**: easing `[0.16, 1, 0.3, 1]` (`LUX` in `src/lib/motion.ts`, `ease-lux` in CSS); masked text reveals and plate settle in `src/components/Reveal.tsx`.
- `fuse.js` search; `lucide-react` icons.

## 3. Layout
- **Header** (`TopBar.tsx`): `Taku.` wordmark · pills for Search (⌘K), Vault, `ENGINEER | WORLDVIEW`, and Menu (full-screen two-column drawer with live previews).
- **Engineer mode** (`#/engineer`): Cover → sheet: Intro (a short `profile.headline` filled in word by word, then three black strips from `profile.marquee` — `Ticker.tsx` — tilted a few degrees against each other at random per visit, never overlapping, in Anton capitals (white, white dots) drifting slowly left, right, left) → **Contents** (`Segments.tsx`: all five parts side by side in one row; the card under the pointer/focus expands while the others narrow and turn their titles sideways; phones get a stack) → `01` Career (`#calibre`: RF project cards with slide-over dossiers, RF skills) → `02` Sport (`#sport`: personal records, body stats, "The sporting thread" timeline from `profile.training.journey`; the training heatmap only shows when `training.sessions` has real dates — the Athletics & Teams ledger was removed at the owner's request) → `03` Life story (`#archive`: dossier infobox, chapters accordion + sticky index with school crests from `public/media/logos/` via a chapter's `logo`, footnotes numbered in reading order) → `04` Stream (pill tab filters — empty categories hide —; the page shows only the first six plates, cropped 4:3, then a dark "view all" panel with a fan of the remaining photos that opens `StreamGallery.tsx`: a full-screen dark masonry wall of every plate at its true aspect (3:4 / 4:5 / 4:3 / 16:9), revealed by a circular aperture growing from the click point; plates open the lightbox above it; dates optional; the Training & Physique category was removed at the owner's request) → dark footer.
- Each part's photograph comes from `src/data/segments.json` (`image`, a path under `public/`); empty shows a "Photograph to follow" placeholder (`SegmentImage.tsx`). It appears on its Contents card, beside its section title (`SectionHead segment=…`) and in the menu preview.
- Scope: RF engineering only — no VLSI / FPGA / Verilog / RISC-V, embedded or MATLAB/DSP project work (Hygiene Hero was removed at the owner's request).
- **Worldview mode** (`#/worldview`): Atheism & Rational Inquiry · Anti-Natalism (Benatar) · Personal Philosophy.
- Deep links: `#/<mode>/<element-id>`, e.g. `#/engineer/project-yagi-array`, `#/engineer/plate-s01`, `#/worldview/anti-natalism`.
- Project covers are generated per discipline (`ProjectArt.tsx`) until real images exist.

## 4. Content (`src/data/*.json`, typed in `src/data/types.ts`)
- `profile.json`, `wiki.json`, `projects.json`, `stream.json`, `philosophy.json`, `segments.json`.
- Strings containing `TODO: POPULATE_USER_DATA` render as a blue "to add" mark. Never invent personal facts to fill them.
- Life story and profile facts come from the owner's own account (Dec 2026). Years and grades are confirmed by his school and university records. Grades live in `academics.json` (the "Academic record" dropdowns at the end of the Life story); never add candidate, certificate, ID or student numbers.
- Inline footnotes: `[[glossary-id|Display text]]` in wiki/summary text.
- Vault: `stream.json` entries with `"private": true`, unlocked by SHA-256 match against `profile.json → vault.passphraseSha256`. It is a privacy curtain only — private entries ship in the public bundle.

## 5. Deployment
`vite.config.ts` reads `BASE_PATH`; `.github/workflows/deploy.yml` builds and deploys to GitHub Pages on push to `main`.
