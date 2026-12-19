# CLAUDE.md — Takudzwa Antony Masendeke | Personal Archive & Engineering Monograph

## 1. Identity & Core Vision
- **Owner:** Takudzwa Antony Masendeke
- **Primary Title:** RF Engineer
- **Location:** Cape Town, South Africa
- **Design direction (current, chosen by the owner):**
  - **Cover:** editorial portrait hero — `src/sections/Hero.tsx`, pinned (`sticky`) while the page slides up over it. The portrait (`public/media/portrait.jpg`, 892×1115, 4:5) sits behind a fluted frosted-glass **WebGL** shader (`src/components/FrostedPortrait.tsx`, raw WebGL1, no deps). A clear **rectangular window** cuts through the glass: it follows the pointer while it is over the portrait and rests over the eyes otherwise (`EYES` in that file). The name is set across it in Cormorant Garamond with `mix-blend-difference`. Reference: hurma.dev "editorial portrait hero with frosted glass shader".
  - **Everything after the cover behaves like lusion.co** (behaviour and feel only — never copy their name, copy, logo or assets): a rounded sheet that slides over the cover, a statement filled in word by word on scroll (`ScrollWords`), a large tight grotesk display face, pill buttons whose label rolls on hover (`Roll`, `pill()`), a header that hides on scroll down and returns on scroll up, rounded project cards with hover zoom and a labelled cursor disc (`data-cursor="Label"` → `Cursor`), and a dark rounded closing panel.
- **Palette** (`src/index.css` `@theme`): canvas `#EDEDEA` · surface `#E2E2DE` · fg `#0E0F12` · muted `#5E6168` · faint `#8D9096` · accent `#2B3BFF` (electric blue) · night `#0B0C0F` (footer) · hairlines `rgba(14,15,18,0.1)`. Use the semantic names (`bg-canvas`, `text-fg`, `text-accent`, `border-line`…), not raw hex.
- No glassmorphism UI, backdrop-blur cards or neon gradients — the frosted glass belongs to the cover shader only.

## 2. Typography & Motion
- Display: **Inter Tight** via the `.serif` class (historic name: it is the display face, medium weight, `-0.045em`). Cover name only: **Cormorant Garamond** via `.editorial`.
- Body/UI: **DM Sans**; small labels uppercase tracked. Telemetry/specs/dates/indices: **JetBrains Mono**, `tabular-nums`.
- Fonts are self-hosted via `@fontsource` (no Google Fonts request at runtime).
- **Lenis** inertial scroll (`src/lib/lenis.tsx`). Overlays call `lenis.stop()`; scroll with `scrollToId()` (forced, so it works while a dossier is open).
- **motion**: easing `[0.16, 1, 0.3, 1]` (`LUX` in `src/lib/motion.ts`, `ease-lux` in CSS); masked text reveals and plate settle in `src/components/Reveal.tsx`.
- `fuse.js` search; `lucide-react` icons.

## 3. Layout
- **Header** (`TopBar.tsx`): `TAM.` wordmark · pills for Search (⌘K), Vault, `ENGINEER | WORLDVIEW`, and Menu (full-screen two-column drawer with live previews).
- **Engineer mode** (`#/engineer`): Cover → sheet: Intro statement → `01` Calibre (Hygiene Hero as *Calibre 01*, project cards with slide-over dossiers, Disciplines) → `02` Archive (dossier infobox, I–IV chapters accordion + sticky index, sortable Athletics ledger, numbered footnotes) → `03` Stream (telemetry strip, pill tab filters, 4:5 / 16:9 plates, lightbox) → dark footer.
- **Worldview mode** (`#/worldview`): Atheism & Rational Inquiry · Anti-Natalism (Benatar) · Personal Philosophy.
- Deep links: `#/<mode>/<element-id>`, e.g. `#/engineer/project-riscv-pd`, `#/engineer/plate-s01`, `#/worldview/anti-natalism`.
- Project covers are generated per discipline (`ProjectArt.tsx`) until real images exist.

## 4. Content (`src/data/*.json`, typed in `src/data/types.ts`)
- `profile.json`, `wiki.json`, `projects.json`, `stream.json`, `philosophy.json`.
- Strings containing `TODO: POPULATE_USER_DATA` render as a gold "to add" mark. Never invent personal facts to fill them.
- Inline footnotes: `[[glossary-id|Display text]]` in wiki/summary text.
- Vault: `stream.json` entries with `"private": true`, unlocked by SHA-256 match against `profile.json → vault.passphraseSha256`. It is a privacy curtain only — private entries ship in the public bundle.

## 5. Deployment
`vite.config.ts` reads `BASE_PATH`; `.github/workflows/deploy.yml` builds and deploys to GitHub Pages on push to `main`.
