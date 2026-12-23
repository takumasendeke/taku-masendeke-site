import Fuse from 'fuse.js'
import { ArrowUpRight, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { academics, isTodo, profile, projects, stream, wiki } from '../data'
import { philosophy } from '../data/philosophy'
import { pad } from '../lib/motion'
import type { Mode } from '../lib/useHashRoute'
import { stripWiki } from '../lib/wikiText'
import { Overlay } from './Overlay'

interface Doc {
  id: string
  title: string
  kind: string
  text: string
  mode: Mode
  anchor?: string
}

const clean = (s: string) => s.replaceAll('TODO: POPULATE_USER_DATA', '').replace(/\s+/g, ' ').trim()

function buildDocs(): Doc[] {
  return [
    { id: 'profile', title: profile.name, kind: 'Profile', text: `${profile.title} ${profile.location} ${profile.bio}`, mode: 'engineer' as Mode },
    ...projects.projects.map((p) => ({ id: `p-${p.id}`, title: p.title, kind: p.category, text: `${p.summary} ${p.tags.join(' ')}`, mode: 'engineer' as Mode, anchor: `project-${p.id}` })),
    ...profile.skills.map((s) => ({ id: `s-${s.id}`, title: s.title, kind: 'Discipline', text: s.items.map((i) => `${i.name} ${i.detail}`).join(' '), mode: 'engineer' as Mode, anchor: 'disciplines' })),
    ...(profile.education ?? []).map((e) => ({ id: `ed-${e.id}`, title: e.school, kind: 'Education', text: `${e.years} ${e.place} ${e.note}`, mode: 'engineer' as Mode, anchor: 'education' })),
    ...wiki.chapters.map((c) => ({ id: `c-${c.id}`, title: c.title, kind: 'Life story', text: stripWiki(`${c.lede} ${c.body.join(' ')}`), mode: 'life' as Mode, anchor: c.id })),
    ...wiki.glossary.filter((g) => !isTodo(g.title)).map((g) => ({ id: `g-${g.id}`, title: g.title, kind: 'Note', text: g.summary, mode: 'life' as Mode, anchor: 'archive' })),
    ...academics.records.map((r) => ({ id: `a-${r.id}`, title: `${r.title} · ${r.year}`, kind: 'Academics', text: `${r.headline} ${r.issuer} ${r.rows.map((x) => x.subject).join(' ')} ${(r.honours ?? []).join(' ')}`, mode: 'engineer' as Mode, anchor: 'academics' })),
    ...(profile.training.journey ?? []).map((j, i) => ({ id: `j-${i}`, title: `Sport · ${j.stage}`, kind: 'Sport', text: `${j.place} ${j.items.join(' ')}`, mode: 'life' as Mode, anchor: 'sport' })),
    ...stream.entries.map((e) => ({ id: `e-${e.id}`, title: e.title, kind: 'Plate', text: `${e.category} ${e.location ?? ''} ${e.caption}`, mode: 'life' as Mode, anchor: `plate-${e.id}` })),
    ...philosophy.domains.flatMap((d) => d.entries.map((p) => ({ id: `w-${d.id}-${p.topic}`, title: p.topic, kind: 'Worldview', text: `${d.title} ${p.tags.join(' ')} ${p.text ?? ''} ${p.quote ?? ''}`, mode: 'worldview' as Mode, anchor: `wv-${d.id}` }))),
    ...philosophy.essay.map((e) => ({ id: `w-e-${e.id}`, title: e.title, kind: 'Essay', text: e.body.join(' '), mode: 'worldview' as Mode, anchor: e.id })),
    { id: 'w-synthesis', title: 'Synthesis', kind: 'Worldview', text: [philosophy.thesis, ...philosophy.axioms, ...philosophy.heresies, philosophy.currentTension].join(' '), mode: 'worldview' as Mode, anchor: 'synthesis' },
    ...philosophy.tensions.map((t) => ({ id: `w-t-${t.title}`, title: t.title, kind: 'Tension', text: t.body, mode: 'worldview' as Mode, anchor: 'tensions' })),
  ].map((d) => ({ ...d, text: clean(d.text) }))
}

export function SearchOverlay({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (m: Mode, anchor?: string) => void }) {
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const docs = useMemo(() => buildDocs(), [])
  const fuse = useMemo(() => new Fuse(docs, { keys: [{ name: 'title', weight: 3 }, 'kind', 'text'], threshold: 0.36, ignoreLocation: true }), [docs])
  const results = q.trim() ? fuse.search(q, { limit: 10 }).map((r) => r.item) : docs.slice(0, 6)

  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 80)
    else setQ('')
  }, [open])

  const pick = (d: Doc) => {
    onClose()
    onSelect(d.mode, d.anchor)
  }

  return (
    <Overlay open={open} onClose={onClose} label="Search the archive">
      <div className="mx-auto max-w-5xl px-5 md:px-10">
        <div className="flex h-16 items-center justify-between border-b border-line">
          <p className="label">Search the archive</p>
          <button type="button" onClick={onClose} className="flex items-center gap-3 text-[11px] font-medium tracking-[0.2em] uppercase">
            Close <X className="h-4 w-4" strokeWidth={1.25} />
          </button>
        </div>
        <input
          ref={input}
          value={q}
          onChange={(e) => (setQ(e.target.value), setI(0))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setI((x) => Math.min(x + 1, results.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setI((x) => Math.max(x - 1, 0))
            } else if (e.key === 'Enter' && results[i]) {
              // Consume the key so its activation can't land on whatever regains focus.
              e.preventDefault()
              pick(results[i])
            }
          }}
          placeholder="Antenna, link budget, Benatar…"
          aria-label="Search"
          className="serif mt-14 w-full border-b border-line-2 bg-transparent pb-6 text-[clamp(2.5rem,6vw,4.5rem)] text-fg outline-none placeholder:text-faint focus:border-accent/60"
        />
        <p className="label mt-8 mb-2">{q ? `${results.length} results` : 'Index'}</p>
        <ol className="pb-20">
          {results.map((d, idx) => (
            <li key={d.id}>
              <button
                type="button"
                onMouseMove={() => setI(idx)}
                onClick={() => pick(d)}
                className="group grid w-full grid-cols-[3rem_1fr_auto] items-baseline gap-4 border-b border-line py-5 text-left"
              >
                <span className={`mono text-[12px] ${idx === i ? 'text-accent' : 'text-faint'}`}>{pad(idx + 1)}</span>
                <span className="min-w-0">
                  <span className={`serif block text-[28px] transition-colors duration-500 ${idx === i ? 'text-fg' : 'text-muted'}`}>{d.title}</span>
                  <span className="mt-1 block truncate text-[13px] text-faint">{d.text}</span>
                </span>
                <span className="label flex items-center gap-2">
                  {d.kind}
                  <ArrowUpRight className={`h-3.5 w-3.5 transition-opacity ${idx === i ? 'opacity-100' : 'opacity-0'}`} strokeWidth={1.25} />
                </span>
              </button>
            </li>
          ))}
          {q && results.length === 0 && <li className="serif py-10 text-[28px] text-muted">Nothing in the archive for “{q}”.</li>}
        </ol>
      </div>
    </Overlay>
  )
}
