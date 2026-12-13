import Fuse from 'fuse.js'
import { ArrowRight, BookOpen, Cpu, Images, Search, Sparkles, User } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { isTodo, philosophy, profile, projects, stream, wiki } from '../data'
import type { View } from '../lib/useHashRoute'
import { stripWiki } from '../lib/wikiText'
import { Modal } from './Modal'

interface Doc {
  id: string
  title: string
  kind: string
  text: string
  view: View
  anchor?: string
}

const KIND_ICON: Record<string, typeof Search> = {
  Profile: User,
  Archive: BookOpen,
  Athletics: BookOpen,
  Glossary: BookOpen,
  Project: Cpu,
  Stream: Images,
  Worldview: Sparkles,
}

function buildDocs(unlocked: boolean): Doc[] {
  const docs: Doc[] = [
    { id: 'profile', title: profile.name, kind: 'Profile', text: `${profile.title} ${profile.location} ${profile.bio} ${profile.currentFocus.join(' ')}`, view: 'overview' },
    ...profile.skills.map((s) => ({ id: `skill-${s.id}`, title: s.title, kind: 'Profile', text: `${s.summary} ${s.items.map((i) => `${i.name} ${i.detail}`).join(' ')}`, view: 'engineering' as View, anchor: 'stack' })),
    ...wiki.chapters.map((c) => ({ id: `ch-${c.id}`, title: c.title, kind: 'Archive', text: stripWiki(`${c.lede} ${c.body.join(' ')}`), view: 'archive' as View, anchor: c.id })),
    ...wiki.athletics.filter((a) => !isTodo(a.sport)).map((a, i) => ({ id: `ath-${i}`, title: a.sport, kind: 'Athletics', text: `${a.team} ${a.institution} ${a.stage} ${a.role}`, view: 'archive' as View, anchor: 'athletics' })),
    ...wiki.glossary.filter((g) => !isTodo(g.title)).map((g) => ({ id: `g-${g.id}`, title: g.title, kind: 'Glossary', text: g.summary, view: 'archive' as View })),
    { id: projects.flagship.id, title: projects.flagship.name, kind: 'Project', text: `${projects.flagship.tagline} ${projects.flagship.problem} ${projects.flagship.solution}`, view: 'engineering', anchor: 'hygiene-hero' },
    ...projects.projects.map((p) => ({ id: `p-${p.id}`, title: p.title, kind: 'Project', text: `${p.category} ${p.summary} ${p.tags.join(' ')}`, view: 'engineering' as View, anchor: p.id })),
    ...stream.entries
      .filter((e) => unlocked || !e.private)
      .map((e) => ({ id: `s-${e.id}`, title: e.title, kind: 'Stream', text: `${e.category} ${e.location ?? ''} ${e.caption}`, view: 'stream' as View, anchor: e.id })),
    ...philosophy.essays.map((e) => ({ id: `e-${e.id}`, title: e.title, kind: 'Worldview', text: `${e.thesis} ${e.sections.map((s) => s.heading + ' ' + s.body.join(' ')).join(' ')}`, view: 'worldview' as View, anchor: e.id })),
  ]
  return docs.map((d) => ({ ...d, text: d.text.replaceAll('TODO: POPULATE_USER_DATA', '') }))
}

export function SearchPalette({ open, onClose, onSelect, unlocked }: { open: boolean; onClose: () => void; onSelect: (v: View, anchor?: string) => void; unlocked: boolean }) {
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const fuse = useMemo(() => new Fuse(buildDocs(unlocked), { keys: [{ name: 'title', weight: 3 }, 'kind', 'text'], threshold: 0.38, ignoreLocation: true, includeMatches: false }), [unlocked])
  const results = useMemo(() => (q.trim() ? fuse.search(q, { limit: 12 }).map((r) => r.item) : buildDocs(unlocked).filter((d) => ['profile', 'hygiene-hero', 'ch-university', 'e-atheism'].includes(d.id))), [q, fuse, unlocked])

  useEffect(() => {
    if (open) {
      setQ('')
      setI(0)
      setTimeout(() => input.current?.focus(), 30)
    }
  }, [open])
  useEffect(() => setI(0), [q])

  const pick = (d: Doc) => {
    onClose()
    onSelect(d.view, d.anchor)
  }

  return (
    <Modal open={open} onClose={onClose} label="Search" className="max-w-xl">
      <div className="flex items-center gap-3 border-b border-hairline px-5">
        <Search className="h-[18px] w-[18px] text-ink-3" strokeWidth={1.5} />
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setI((x) => Math.min(x + 1, results.length - 1))
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault()
              setI((x) => Math.max(x - 1, 0))
            }
            if (e.key === 'Enter' && results[i]) pick(results[i])
          }}
          placeholder="Search projects, archive, stream, essays…"
          className="h-14 w-full bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-3"
          aria-label="Search"
        />
        <kbd className="rounded-md px-1.5 py-0.5 text-[11px] text-ink-3 shadow-[inset_0_0_0_1px_var(--color-hairline)]">esc</kbd>
      </div>
      <ul className="max-h-[55vh] overflow-y-auto p-2" role="listbox">
        {!q && <li className="eyebrow px-3 pb-1 pt-2">Suggested</li>}
        {results.length === 0 && <li className="px-3 py-8 text-center text-[14px] text-ink-3">No results for “{q}”</li>}
        {results.map((d, idx) => {
          const Icon = KIND_ICON[d.kind] ?? Search
          return (
            <li key={d.id} role="option" aria-selected={idx === i}>
              <button
                type="button"
                onMouseMove={() => setI(idx)}
                onClick={() => pick(d)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${idx === i ? 'bg-white/[0.08]' : ''}`}
              >
                <Icon className="h-4 w-4 shrink-0 text-ink-3" strokeWidth={1.5} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-ink">{d.title}</span>
                  <span className="block truncate text-[12px] text-ink-3">{d.text.slice(0, 90)}</span>
                </span>
                <span className="text-[11px] text-ink-3">{d.kind}</span>
                {idx === i && <ArrowRight className="h-3.5 w-3.5 text-ink-2" strokeWidth={1.5} />}
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
