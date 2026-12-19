# CLAUDE.md — Takudzwa Antony Masendeke | Personal Archive & Engineering Monograph

## 1. Identity & Core Vision
- **Owner:** Takudzwa Antony Masendeke
- **Primary Title:** RF Engineer
- **Location:** Cape Town, South Africa
- **Design Direction:** Inspired by Audemars Piguet's editorial site — high-horology luxury editorial meets precision RF & hardware engineering. (Inspiration only: never use their name, marks or assets on the site.)
- **Cover (override, requested by the owner):** an editorial portrait hero — `src/sections/Hero.tsx` on a light paper page (`paper #EDEDEA`, `ink #0E0F12`, `ink-2 #6B6E74`), the portrait (`public/media/portrait.jpg`) behind a fluted frosted-glass **WebGL** shader (`src/components/FrostedPortrait.tsx`, raw WebGL1, no deps) that clears around the pointer and drifts when idle, with the name set across it in `mix-blend-difference`. The top bar takes dark ink over it (`light` prop) until it turns solid. Reference: hurma.dev "editorial portrait hero with frosted glass shader".
- **Anti-AI Rules (STRICT, everywhere except that shader cover):**
  - **NO** glassmorphism UI, backdrop-blur cards, floating iOS docks, neon gradients, or bubbly rounded UI.
  - Sharp architectural geometry (`0px`–`2px` radius — enforced in `src/index.css` `@theme`), `1px` hairlines (`rgba(255,255,255,0.09)`), generous negative space, high-contrast editorial pacing.
  - **Palette:** canvas `#08090B` · surface `#111317` · ink `#F4F4F2` · secondary `#8E9299` · accents `#C5A880` (champagne gold), `#D8DCE3` (polished steel).

## 2. Typography & Motion
- Display: **Cormorant Garamond** (light, `-0.02em`); sub-labels uppercase tracked `0.2em`.
- Body/UI: **DM Sans**. Telemetry/specs/dates/indices: **JetBrains Mono**, `tabular-nums`.
- Fonts are self-hosted via `@fontsource` (no Google Fonts request at runtime).
- **Lenis** inertial scroll (`src/lib/lenis.tsx`). Overlays call `lenis.stop()`; scroll with `scrollToId()`.
- **motion**: easing `[0.16, 1, 0.3, 1]` (`LUX` in `src/lib/motion.ts`); masked text reveals, `1.06 → 1.0` plate settle, `scaleX 0 → 1` hairlines — primitives in `src/components/Reveal.tsx`.
- `fuse.js` search; `lucide-react` icons at `strokeWidth={1.25}`.

## 3. Layout
- **Top bar** (sticky, transparent → solid): `TAM` + `MENU` (full-screen two-column drawer with live previews) · centred tracked name · scroll-progress dial, `SEARCH` (⌘K), `VAULT`, `ENGINEER | WORLDVIEW`.
- **Engineer mode** (`#/engineer`): Hero cover → `01` Calibre (Hygiene Hero as *Calibre 01*, the Monograph table with slide-over dossiers, Disciplines) → `02` Archive (dossier infobox, I–IV chapters accordion + sticky index, sortable Athletics ledger, numbered footnotes) → `03` Stream (telemetry strip, underlined tab filters, 4:5 / 16:9 plates, lightbox).
- **Worldview mode** (`#/worldview`): Atheism & Rational Inquiry · Anti-Natalism (Benatar) · Personal Philosophy.
- Deep links: `#/<mode>/<element-id>`, e.g. `#/engineer/project-riscv-pd`, `#/engineer/plate-s01`, `#/worldview/anti-natalism`.

## 4. Content (`src/data/*.json`, typed in `src/data/types.ts`)
- `profile.json`, `wiki.json`, `projects.json`, `stream.json`, `philosophy.json`.
- Strings containing `TODO: POPULATE_USER_DATA` render as a gold "to add" mark. Never invent personal facts to fill them.
- Inline footnotes: `[[glossary-id|Display text]]` in wiki/summary text.
- Vault: `stream.json` entries with `"private": true`, unlocked by SHA-256 match against `profile.json → vault.passphraseSha256`. It is a privacy curtain only — private entries ship in the public bundle.

## 5. Deployment
`vite.config.ts` reads `BASE_PATH`; `.github/workflows/deploy.yml` builds and deploys to GitHub Pages on push to `main`.
