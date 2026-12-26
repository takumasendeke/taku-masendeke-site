/**
 * Content model for every JSON file in src/data.
 * "TODO: POPULATE_USER_DATA" marks what the owner still has to supply; finished.ts keeps it off the site.
 * JSON has no comments, so each file also carries a top-level "_todo" note.
 */

// ---------- profile.json ----------
export interface InfoboxRow {
  label: string
  value: string
}

export interface Benchmark {
  label: string
  value: string
  unit?: string
  note?: string
}

export interface SkillGroup {
  id: string
  title: string
  summary: string
  items: { name: string; detail: string }[]
}

export interface Profile {
  _todo?: string
  name: string
  shortName: string
  title: string
  location: string
  tagline: string
  bio: string
  /** Short main statement on the intro. */
  headline?: string
  /** What the owner is looking for, as on the CV: under the statement and beside Engineer's "Let's talk". */
  seeking?: string
  /** Intro ticker rows: each row is a list of phrases separated by dots. */
  marquee?: string[][]
  currentFocus: string[]
  contact: { email: string; linkedin: string; github: string }
  cvUrl: string
  /** Search and link-preview metadata; read at build time by vite.seo.ts, not by the app. */
  seo: {
    description: string
    alternateNames: string[]
    knowsAbout: string[]
    affiliation: { name: string; url?: string }
    alumniOf: { name: string; locality: string; country: string }[]
    /** Search Console's HTML-tag verification code: public (it is printed in the page) and kept, as Google re-checks it. */
    googleSiteVerification?: string
  }
  /** Roles, newest first (Career → Record). */
  experience?: { period: string; role: string; org: string; place: string; points: string[] }[]
  certifications?: { name: string; issuer: string; year: string; detail?: string; modules?: InfoboxRow[] }[]
  awards?: { year: string; name: string; detail?: string }[]
  /** The schools, oldest first (Engineer → Education): crest, years and one short line each. */
  education?: { id: string; school: string; place: string; years: string; note: string; logo: string }[]
  infobox: InfoboxRow[]
  skills: SkillGroup[]
  training: {
    benchmarks: Benchmark[]
    /** ISO dates (YYYY-MM-DD) of completed sessions; drives the heatmap. */
    sessions: string[]
    body?: Benchmark[]
    /** Sports by stage of life, shown as a short timeline in the Sport section. */
    journey?: { stage: string; place: string; items: string[] }[]
  }
}

// ---------- wiki.json ----------
export interface WikiChapter {
  id: string
  title: string
  period: string
  lede: string
  /** Paragraphs. Wrap glossary terms as [[term-id|Display text]] to make inline wiki links. */
  body: string[]
  facts?: InfoboxRow[]
  /** Optional crest/logo under public/, shown beside the chapter title. */
  logo?: string
}

export interface GlossaryTerm {
  id: string
  title: string
  kind: 'School' | 'Team' | 'Concept' | 'Person' | 'Place' | 'Tool'
  summary: string
  link?: string
  /** Optional image under public/ shown in the footnote card. */
  image?: string
}

export interface Wiki {
  _todo?: string
  title: string
  summary: string
  chapters: WikiChapter[]
  glossary: GlossaryTerm[]
}

// ---------- projects.json ----------
export type ProjectCategory = 'RF'

/** One step of a project's "How it works" walkthrough. */
export interface HowStep {
  title: string
  body: string
  /** The relation behind the step, set on its own line. */
  math?: string
}

export interface Project {
  id: string
  title: string
  category: ProjectCategory
  year: string
  summary: string
  /** What came out of it, for the page's closing "In short"; left out while it would only repeat the summary. */
  description: string
  /** What it is built in (tool or language), shown as chips on the tile and on its page. */
  stack: string[]
  /** The tile's generated cover until a screenshot is chosen as `cover`. */
  art: 'yagi' | 'match' | 'line' | 'tworay'
  /** Optional cover image under public/ (e.g. the app's home page). */
  cover?: string
  /** Figures and screenshots under public/, the app's home page first. The project's page leaves the part out until there are some. */
  shots?: { src: string; caption: string }[]
  /** How it works, in order. */
  how: HowStep[]
  specs: InfoboxRow[]
  /** Ordered stages rendered as a block diagram. */
  blocks: string[]
  tags: string[]
  github?: string
}

export interface Projects {
  _todo?: string
  /** YYYY-MM-DD, when any project last changed: the sitemap's date for their pages (vite.seo.ts). */
  updated: string
  projects: Project[]
}

// ---------- stream.json ----------
export type StreamCategory = 'Photography' | 'RF & Lab' | 'Life'

export interface StreamEntry {
  id: string
  title: string
  category: StreamCategory
  /** YYYY-MM-DD. Optional: undated plates keep their order in stream.json. */
  date?: string
  location?: string
  /** Path under public/ (e.g. "media/cape-point.jpg") or absolute URL. An entry without one waits off the site. */
  image?: string
  /** Portrait plate or landscape plate. */
  aspect: '4:5' | '3:4' | '4:3' | '16:9'
  gear?: string
  caption: string
  metrics?: InfoboxRow[]
}

export interface Stream {
  _todo?: string
  entries: StreamEntry[]
}

// ---------- philosophy.json ----------
/** One position in the matrix: the topic, at most two formal tags (each explained in `terms`) and the
 *  position in plain words. An entry marked `open` has no text yet: it waits in the JSON and stays
 *  off the site until it is written (src/data/philosophy.ts). */
export interface Position {
  topic: string
  tags: string[]
  text?: string
  quote?: string
  open?: boolean
}

export interface Domain {
  id: string
  title: string
  entries: Position[]
}

export interface Book {
  work: string
  author: string
  year?: string
  note?: string
}

export interface Philosophy {
  _todo?: string
  /** The landing's line; also the page's description in search results and link previews (vite.seo.ts). */
  lede: string
  /** YYYY-MM-DD: "Last updated" in the header, and the date the sitemap gives. */
  updated: string
  intro: string
  /** The essay at the top. `id` is the part's place in the address: /worldview/#<id>. */
  essay: { id: string; title: string; body: string[] }[]
  thesis: string
  axioms: string[]
  heresies: string[]
  currentTension: string
  tensions: { title: string; body: string }[]
  domains: Domain[]
  /** What each formal tag means, in one plain line (on hover or tap). Every tag needs one. */
  terms: Record<string, string>
  /** The only books the page names (the owner's list): read, and next to read. */
  reading: { read: Book[]; next: Book[] }
  /** "Changed my mind", newest first: only changes the owner has confirmed. */
  changes: { date: string; before: string; now: string; why: string }[]
}

// ---------- segments.json ----------
export type SegmentId = 'career' | 'sport' | 'story' | 'stream' | 'worldview'
export interface Segment {
  id: SegmentId
  title: string
  kicker: string
  summary: string
  /** Path under public/, e.g. "media/sections/career.jpg". Empty → placeholder. */
  image: string
  imageAlt: string
  /** CSS object-position for the crop, e.g. "68% 50%". */
  imagePosition?: string
  mode: 'engineer' | 'life' | 'worldview'
  anchor?: string
}
export interface Segments {
  segments: Segment[]
}

/** One row of an academic record: a subject or course and its result. */
export interface AcademicRow {
  code?: string
  subject: string
  /** Letter grade, class or status as printed on the record. */
  grade?: string
  /** Percentage or score. */
  mark?: string
}

/** One results document (an exam series or a university year), shown as a dropdown. */
export interface AcademicRecord {
  id: string
  year: string
  title: string
  issuer: string
  /** Short result line shown on the closed row, e.g. "A* A* A* A A". */
  headline: string
  columns: { subject: string; grade?: string; mark?: string }
  rows: AcademicRow[]
  honours?: string[]
  note?: string
}

export interface Academics {
  intro: string
  records: AcademicRecord[]
}
