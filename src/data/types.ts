/**
 * Content model for every JSON file in src/data.
 * Any string containing "TODO: POPULATE_USER_DATA" is a placeholder awaiting real content.
 * JSON has no comments, so each file also carries a top-level "_todo" note.
 */

export const TODO = 'TODO: POPULATE_USER_DATA'
export const isTodo = (s?: string) => !s || s.includes(TODO)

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
  currentFocus: string[]
  contact: { email: string; linkedin: string; github: string }
  cvUrl: string
  infobox: InfoboxRow[]
  skills: SkillGroup[]
  training: {
    benchmarks: Benchmark[]
    /** ISO dates (YYYY-MM-DD) of completed sessions; drives the heatmap. */
    sessions: string[]
  }
  vault: {
    /** Hex SHA-256 of the vault passphrase. Generate with: printf 'your-pass' | sha256sum */
    passphraseSha256: string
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
}

export interface SportRecord {
  sport: string
  ageRange: string
  years: string
  team: string
  institution: string
  stage: 'Pre-School' | 'Primary School' | 'High School' | 'University' | 'Adult'
  role: string
  highlight?: string
}

export interface GlossaryTerm {
  id: string
  title: string
  kind: 'School' | 'Team' | 'Concept' | 'Person' | 'Place'
  summary: string
  link?: string
}

export interface Wiki {
  _todo?: string
  title: string
  summary: string
  chapters: WikiChapter[]
  athletics: SportRecord[]
  glossary: GlossaryTerm[]
}

// ---------- projects.json ----------
export type ProjectCategory = 'RF' | 'FPGA' | 'Signal Processing' | 'Embedded' | 'Software'

export interface Project {
  id: string
  title: string
  category: ProjectCategory
  year: string
  summary: string
  description: string
  specs: InfoboxRow[]
  /** Ordered stages rendered as a block diagram. */
  blocks: string[]
  tags: string[]
  github?: string
}

export interface FlagshipStage {
  id: string
  label: string
  caption: string
  /** Seconds the demo dwells on this stage. */
  duration: number
}

export interface Flagship {
  id: string
  name: string
  tagline: string
  problem: string
  solution: string
  impact: string[]
  architecture: { layer: string; components: string[] }[]
  pipeline: { step: string; detail: string }[]
  stages: FlagshipStage[]
  specs: InfoboxRow[]
  github?: string
}

export interface Projects {
  _todo?: string
  flagship: Flagship
  projects: Project[]
}

// ---------- stream.json ----------
export type StreamCategory = 'Photography' | 'Training & Physique' | 'Hardware & Lab' | 'Life'

export interface StreamEntry {
  id: string
  title: string
  category: StreamCategory
  date: string
  location?: string
  /** Path under public/ (e.g. "media/cape-point.jpg") or absolute URL. Empty → generated plate. */
  image?: string
  aspect: '4:5' | '1:1' | '3:2' | '9:16'
  gear?: string
  caption: string
  metrics?: InfoboxRow[]
  private: boolean
}

export interface Stream {
  _todo?: string
  entries: StreamEntry[]
}

// ---------- philosophy.json ----------
export interface Essay {
  id: string
  title: string
  kicker: string
  thesis: string
  sections: { heading: string; body: string[] }[]
  references?: { author: string; work: string; year?: string }[]
}

export interface Philosophy {
  _todo?: string
  intro: string
  essays: Essay[]
  principles: { title: string; body: string }[]
}
