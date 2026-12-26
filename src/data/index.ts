import profileJson from './profile.json'
import academicsJson from './academics.json'
import projectsJson from './projects.json'
import segmentsJson from './segments.json'
import streamJson from './stream.json'
import { finished } from './finished'
import type { Academics, Profile, Projects, Segment, SegmentId, Segments, Stream, Wiki } from './types'
import wikiJson from './wiki.json'

// Placeholders for what the owner still has to supply stay off the site (finished.ts). A skill, a paragraph
// or a photograph with nothing left to show is not listed at all.
const me = finished<Profile>(profileJson)
const story = finished<Wiki>(wikiJson)
const photos = finished<Stream>(streamJson)

export const profile: Profile = { ...me, skills: me.skills.map((g) => ({ ...g, items: g.items.filter((i) => i.detail) })) }
export const academics = finished<Academics>(academicsJson)
export const wiki: Wiki = { ...story, chapters: story.chapters.map((c) => ({ ...c, body: c.body.filter(Boolean) })) }
export const projects = finished<Projects>(projectsJson)
export const stream: Stream = { ...photos, entries: photos.entries.filter((e) => e.image) }
export const segments = (segmentsJson as Segments).segments
export const segment = (id: SegmentId) => segments.find((s) => s.id === id) as Segment

/** Where "write to me" and "Let's talk" lead. */
export const contactUrl = profile.contact.email ? `mailto:${profile.contact.email}` : profile.contact.linkedin

export * from './types'
