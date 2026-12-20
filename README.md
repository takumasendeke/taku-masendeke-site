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
| `profile.json` | Dossier infobox, bio, disciplines, CV link, training records + session dates, vault hash |
| `wiki.json` | Life story chapters I–IV (optional `logo` crest per chapter), footnote glossary (optional `image` per note) |
| `segments.json` | The parts of the site (Career, Sport, Life story, Stream, Worldview) and the photograph for each |
| `projects.json` | RF projects shown as cards in Career, each with a slide-over dossier |
| `stream.json` | Plates (`aspect`: `"4:5"` or `"16:9"`; `private: true` hides behind the vault) |
| `philosophy.json` | Worldview essays and Personal Philosophy principles |

- `TODO: POPULATE_USER_DATA` shows on the site as a small blue **to add** mark.
- `training.sessions` is **sample data** so the telemetry grid renders. Replace it with real dates.
- Every project `github` field is empty; dossiers say "Repository link to follow" until filled.
- Photos go in `public/media/`, referenced as `"image": "media/file.jpg"`. CV: `public/cv.pdf` + `"cvUrl": "cv.pdf"`.
- Footnotes: write `[[glossary-id|Display text]]` in chapter text or the summary.

## Vault

Default passphrase: **`change-me`**. Set your own:

```bash
printf 'your passphrase' | sha256sum
```

Put the hash in `profile.json → vault.passphraseSha256`. **This is a privacy curtain, not security**:
a static site ships private entries in its public JavaScript. Keep anything sensitive out of `stream.json`.

## Deploying

Push to `main`, then set **Settings → Pages → Source: GitHub Actions**. The workflow builds with
`BASE_PATH=/<repo-name>/` (use `/` for a `<user>.github.io` repo). Hash routing means deep links work on Pages.
