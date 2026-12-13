# Takudzwa Antony Masendeke — Personal Hub & Archive

Vite + React 19 + TypeScript + Tailwind CSS v4. Deploys to GitHub Pages.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build to dist/
```

## Editing content

All content lives in `src/data/*.json`. No component changes needed.

| File | Holds |
| --- | --- |
| `profile.json` | Bio, infobox, contact, skills table, CV link, training benchmarks + session dates (heatmap), vault hash |
| `wiki.json` | Archive chapters, athletics table, glossary for inline wiki links |
| `projects.json` | Hygiene Hero showcase + portfolio projects |
| `stream.json` | Photos / training / lab / life entries (`private: true` hides behind the vault) |
| `philosophy.json` | Worldview essays and principles |

- Any value containing `TODO: POPULATE_USER_DATA` renders as a small **To add** tag on the site.
- `training.sessions` in `profile.json` is **sample data** so the heatmap renders. Replace it.
- Inline wiki links: write `[[glossary-id|Display text]]` in chapter text or the summary.
- Photos: drop files in `public/media/` and set `"image": "media/your-file.jpg"`.
- CV: put the PDF in `public/` and set `"cvUrl": "cv.pdf"`.

## Private vault

The lock in the dock asks for a passphrase. Its SHA-256 is compared against
`profile.json → vault.passphraseSha256`. The default passphrase is **`change-me`**. Set your own:

```bash
printf 'your passphrase' | sha256sum
```

**This is a privacy curtain, not security.** GitHub Pages is static, so private entries ship in the
public JavaScript bundle and anyone can read them in the page source. Don't put anything sensitive in
`stream.json`.

## Deploying

1. Push to a GitHub repo on `main`.
2. Repo **Settings → Pages → Source: GitHub Actions**.
3. `.github/workflows/deploy.yml` builds with `BASE_PATH=/<repo-name>/`. For a `<user>.github.io`
   repo, change that to `/`.

Routing is hash-based (`#/stream`, `#/engineering/hygiene-hero`), so deep links work on Pages.

## Libraries

- `motion`: scroll-linked hero, springs (`stiffness 380, damping 30`), `layoutId` transitions
- `vaul`: swipe-to-dismiss sheets (stream lightbox, project details)
- `fuse.js`: ⌘K search across every data file
- `@glinui/ui`: the `useLiquidGlass` SVG-refraction hook (Chromium; frosted fallback elsewhere).
  Imported through a Vite alias straight to the hook, because the package's barrel isn't tree-shakeable.
- `lucide-react`: icons at 1.5px stroke
