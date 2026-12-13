import type { ReactNode } from 'react'
import { Txt } from '../components/Txt'
import { WikiLink } from '../components/WikiLink'

/** Renders "[[id|Text]]" or "[[id]]" tokens as inline wiki links. */
export function renderWikiText(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<Txt key={`t${last}`}>{text.slice(last, m.index)}</Txt>)
    out.push(<WikiLink key={m.index} id={m[1]} label={m[2]} />)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(<Txt key={`t${last}`}>{text.slice(last)}</Txt>)
  return out
}

export const stripWiki = (text: string) =>
  text.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, id, label) => label ?? id)
