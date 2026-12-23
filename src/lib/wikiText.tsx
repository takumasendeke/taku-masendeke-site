import type { ReactNode } from 'react'
import { Footnote } from '../components/Footnote'

const RE = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g

/** Renders "[[id|Text]]" tokens as numbered footnote links. */
export function renderWikiText(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(RE)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(<Footnote key={m.index} id={m[1]} label={m[2]} />)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export const stripWiki = (text: string) => text.replace(RE, (_, id, label) => label ?? id)
