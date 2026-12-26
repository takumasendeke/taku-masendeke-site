import { profile } from '../data'
import { hrefOf, type Mode } from '../lib/useHashRoute'

const bare = (url: string) => url.replace(/^(https?:\/\/(www\.)?|mailto:)/, '').replace(/\/$/, '')

/** The head of a printed page, in place of the landing: who this is and where to write. Only paper sees it. */
export function PrintHead({ mode, project }: { mode: Mode; project?: string }) {
  const { email, linkedin, github } = profile.contact
  const here = new URL(project || mode !== 'engineer' ? hrefOf(mode, project && `project-${project}`) : import.meta.env.BASE_URL, location.origin).href
  return (
    <header className="mb-rhythm hidden border-b border-fg pb-4 print:block">
      <p className="serif text-[34px]">{profile.name}</p>
      <p className="mt-2 text-[15px]">
        {profile.title} — {profile.location}
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-5 text-[13px] text-muted">
        {[email && `mailto:${email}`, linkedin, github, here].filter(Boolean).map((url) => (
          <li key={url}>
            <a href={url}>{bare(url!)}</a>
          </li>
        ))}
      </ul>
    </header>
  )
}
