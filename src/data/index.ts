import philosophyJson from './philosophy.json'
import profileJson from './profile.json'
import projectsJson from './projects.json'
import streamJson from './stream.json'
import type { Philosophy, Profile, Projects, Stream, Wiki } from './types'
import wikiJson from './wiki.json'

export const profile = profileJson as Profile
export const wiki = wikiJson as Wiki
export const projects = projectsJson as Projects
export const stream = streamJson as Stream
export const philosophy = philosophyJson as Philosophy

export * from './types'
