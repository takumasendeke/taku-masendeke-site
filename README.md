# Takudzwa Antony Masendeke — Engineering Monograph & Personal Archive

Vite · React 19 · TypeScript · Tailwind CSS v4 · motion · Lenis · fuse.js. Deploys to GitHub Pages.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build → dist/
```

## Editing content

Everything lives in `src/data/*.json`. No component changes needed.

| File | Holds |
| --- | --- |
| `profile.json` | Dossier infobox, bio, disciplines, experience, certifications, awards, CV link, training records + session dates, search metadata (`seo`) |
| `wiki.json` | Life story chapters I–IV (optional `logo` crest per chapter), footnote glossary (optional `image` per note) |
| `segments.json` | The parts of the site (Career, Sport, Life story, Stream, Worldview) and the photograph for each |
| `projects.json` | RF projects: a card in Career and a page each, `/projects/<id>/`. Set `updated` when one changes |
| `stream.json` | Plates (`aspect`: `"3:4"`, `"4:5"`, `"4:3"` or `"16:9"`). Every plate is public |
| `philosophy.json` | Worldview: the essay, synthesis, contradictions, positions by domain, reading, the “Changed my mind” log (`changes`) and the “Last updated” date (`updated`) |

- What is marked `TODO: POPULATE_USER_DATA` stays off the site until it is filled in (`src/data/finished.ts`).
- `training.sessions` is empty, so the training heatmap is hidden. Add real session dates (YYYY-MM-DD) to show it.
- Every project `github` field is empty; the project's page shows a "View repository" button once it is filled. Its `shots` (figures) and a `description` that adds to the `summary` appear the same way.
- A new project also needs a drawing (`src/components/ProjectArt.tsx`) and a preview picture, `public/og-<id>.jpg` (`scripts/capture-og.cjs`).
- Photos go in `public/media/`, referenced as `"image": "media/file.jpg"`. CV: `public/cv/Takudzwa-Masendeke-CV.pdf` + `"cvUrl": "cv/Takudzwa-Masendeke-CV.pdf"`.
- Footnotes: write `[[glossary-id|Display text]]` in chapter text or the summary.
- Worldview positions take at most two `tags`, and each tag needs its one-line meaning in `terms`. An entry with `"open": true` stays off the page until it has a `text` (then remove `open`). Set `updated` when you change the page.

## Deploying

Push to `main` (with **Settings → Pages → Source: GitHub Actions**). The workflow takes the base path from
the Pages address, or from the `SITE_URL` repository variable if set. The build makes six pages: the home page (Engineer and Life, in its
hash), `/worldview/` and one for each project, `/projects/<id>/`, each with its own title and link preview.

## Printing

Every page prints whole, in black on white (`@media print` at the end of `src/index.css`).
