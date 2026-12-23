import profileJson from './profile.json'
import academicsJson from './academics.json'
import projectsJson from './projects.json'
import segmentsJson from './segments.json'
import streamJson from './stream.json'
import type { Academics, Profile, Projects, Segment, SegmentId, Segments, Stream, Wiki } from './types'
import wikiJson from './wiki.json'

export const profile = profileJson as Profile
export const academics = academicsJson as Academics
export const wiki = wikiJson as Wiki
export const projects = projectsJson as Projects
export const stream = streamJson as Stream
export const segments = (segmentsJson as Segments).segments
export const segment = (id: SegmentId) => segments.find((s) => s.id === id) as Segment

/** Where "write to me" and "Let's talk" lead. */
export const contactUrl = profile.contact.email ? `mailto:${profile.contact.email}` : profile.contact.linkedin

export * from './types'
