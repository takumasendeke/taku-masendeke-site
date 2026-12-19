import philosophyJson from './philosophy.json'
import profileJson from './profile.json'
import projectsJson from './projects.json'
import segmentsJson from './segments.json'
import streamJson from './stream.json'
import type { Philosophy, Profile, Projects, Segment, SegmentId, Segments, Stream, Wiki } from './types'
import wikiJson from './wiki.json'

export const profile = profileJson as Profile
export const wiki = wikiJson as Wiki
export const projects = projectsJson as Projects
export const stream = streamJson as Stream
export const philosophy = philosophyJson as Philosophy
export const segments = (segmentsJson as Segments).segments
export const segment = (id: SegmentId) => segments.find((s) => s.id === id) as Segment

export * from './types'
