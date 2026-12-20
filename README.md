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
| `projects.json` | RF projects shown as cards in Career, each with a slide-over dossier |
| `stream.json` | Plates (`aspect`: `"3:4"`, `"4:5"`, `"4:3"` or `"16:9"`). Every plate is public |
| `philosophy.json` | Worldview essays and Personal Philosophy principles |

- `TODO: POPULATE_USER_DATA` shows on the site as a small blue **to add** mark.
- `training.sessions` is empty, so the training heatmap is hidden. Add real session dates (YYYY-MM-DD) to show it.
- Every project `github` field is empty; dossiers say "Repository link to follow" until filled.
- Photos go in `public/media/`, referenced as `"image": "media/file.jpg"`. CV: `public/cv/Takudzwa-Masendeke-CV.pdf` + `"cvUrl": "cv/Takudzwa-Masendeke-CV.pdf"`.
- Footnotes: write `[[glossary-id|Display text]]` in chapter text or the summary.

## Deploying

Push to `main` (with **Settings → Pages → Source: GitHub Actions**). The workflow takes the base path from
the Pages address, or from the `SITE_URL` repository variable if set. Hash routing means deep links work on Pages.
