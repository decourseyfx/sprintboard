import type { Quarter, Sprint } from '../store/types'

const SPRINT_DAYS = 14 // calendar cadence: each sprint occupies a 14-day block
const WORK_SPAN = 11 // Mon -> the second Friday; the window we display (e.g. Jul 6 – 17)

function iso(d: Date): string {
  // Local-date ISO (yyyy-mm-dd) without timezone shifting.
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseIso(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

function quarterOf(month: number): Quarter {
  // month is 0-based. Jan-Mar=Q1 ... Oct-Dec=Q4.
  return (Math.floor(month / 3) + 1) as Quarter
}

/** First Monday on or after Jan 1 of `year`. */
function firstMondayOfYear(year: number): Date {
  const d = new Date(year, 0, 1)
  const delta = (1 - d.getDay() + 7) % 7 // getDay(): 0=Sun..6=Sat; advance to Monday
  return addDays(d, delta)
}

/**
 * Generate 2-week sprints across `year`, anchored to MONDAYS. Sprints start every
 * 14 days from the year's first Monday, so the cadence falls on real working
 * weeks (in 2026 this places a sprint at Mon Jul 6 – Fri Jul 17). The displayed
 * window runs Mon -> the second Friday (start + 11 days); the underlying block is
 * still 14 days, so columns stay contiguous and gap-free.
 *
 * A sprint's quarter is derived from its START date, so it's deterministic even
 * when a block straddles a quarter boundary.
 */
export function generateSprints(year: number): Sprint[] {
  const sprints: Sprint[] = []
  const yearEnd = new Date(year, 11, 31)
  let cursor = firstMondayOfYear(year)
  let index = 0

  while (cursor <= yearEnd) {
    const start = new Date(cursor)
    let displayEnd = addDays(start, WORK_SPAN)
    if (displayEnd > yearEnd) displayEnd = yearEnd

    sprints.push({
      id: `${year}-S${String(index + 1).padStart(2, '0')}`,
      index,
      start: iso(start),
      end: iso(displayEnd),
      quarter: quarterOf(start.getMonth()),
    })

    cursor = addDays(cursor, SPRINT_DAYS)
    index++
  }

  return sprints
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Short human label for a sprint window, e.g. "Jul 6 – 17" or "Jun 22 – Jul 3". */
export function sprintDateLabel(sprint: Sprint): string {
  const [, sm, sd] = sprint.start.split('-').map(Number)
  const [, em, ed] = sprint.end.split('-').map(Number)
  const startStr = `${MONTHS[sm - 1]} ${sd}`
  const endStr = sm === em ? `${ed}` : `${MONTHS[em - 1]} ${ed}`
  return `${startStr} – ${endStr}`
}

/**
 * Index of the sprint containing `date`, or -1 if outside the year. Containment
 * uses the full 14-day block (not just the displayed Mon–Fri window), so the
 * "today" marker still resolves on weekends. Used to draw the today marker.
 */
export function sprintIndexForDate(sprints: Sprint[], date: Date): number {
  const target = iso(date)
  return sprints.findIndex((s) => {
    const blockEnd = iso(addDays(parseIso(s.start), SPRINT_DAYS - 1))
    return target >= s.start && target <= blockEnd
  })
}
