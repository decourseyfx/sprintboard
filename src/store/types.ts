// Core data model.
//
// Design rule that protects the future backend swap: a Feature stores WHICH
// sprint it belongs to (`sprintId`), never a pixel position. That maps straight
// onto a database row. Sprints themselves are *derived* from the calendar (see
// lib/sprints.ts) and are never persisted, so the grid can never drift.

export type Quarter = 1 | 2 | 3 | 4

export interface Feature {
  id: string
  title: string
  color: string
  /** id of the sprint this feature sits in, or null when it lives in the backlog tray */
  sprintId: string | null
  /** RICE prioritisation score; drives default ranking. Defaults to 0 (ranks last). */
  rice?: number
  /** Jira issue/epic key (e.g. "MLI-241"), shown in brackets before the title */
  jiraKey?: string
  /** Direct link to the Jira epic; when set, the card title becomes a link */
  jiraUrl?: string
}

export interface Sprint {
  id: string
  /** 0-based position in the year */
  index: number
  /** ISO date (yyyy-mm-dd) of the first day */
  start: string
  /** ISO date (yyyy-mm-dd) of the last day */
  end: string
  quarter: Quarter
}

export interface Roadmap {
  features: Feature[]
}
