import type { Feature, Quarter, Sprint } from '../store/types'
import { SprintColumn } from './SprintColumn'

// Group consecutive sprints by quarter so the band can span them.
function quarterGroups(sprints: Sprint[]): { quarter: Quarter; count: number }[] {
  const groups: { quarter: Quarter; count: number }[] = []
  for (const s of sprints) {
    const last = groups[groups.length - 1]
    if (last && last.quarter === s.quarter) last.count++
    else groups.push({ quarter: s.quarter, count: 1 })
  }
  return groups
}

export function TimelineGrid({
  sprints,
  features,
  todayIndex,
  layout,
  editable,
  onDelete,
  onRename,
  onRice,
  onSortByRice,
}: {
  sprints: Sprint[]
  features: Feature[]
  todayIndex: number
  layout: 'horizontal' | 'vertical'
  editable: boolean
  onDelete: (id: string) => void
  onRename: (id: string, title: string) => void
  onRice: (id: string, rice: number) => void
  onSortByRice: (sprintId: string) => void
}) {
  const bySprint = (id: string) => features.filter((f) => f.sprintId === id)

  return (
    <div className={'grid grid--' + layout}>
      {layout === 'horizontal' && (
        <div className="qband">
          {quarterGroups(sprints).map((g, i) => (
            <div
              key={i}
              className={'qband__cell qband__cell--q' + g.quarter}
              style={{ width: `calc(var(--col-width) * ${g.count})` }}
            >
              Q{g.quarter}
            </div>
          ))}
        </div>
      )}
      <div className="track">
        {sprints.map((s) => (
          <SprintColumn
            key={s.id}
            sprint={s}
            features={bySprint(s.id)}
            isToday={s.index === todayIndex}
            editable={editable}
            onDelete={onDelete}
            onRename={onRename}
            onRice={onRice}
            onSortByRice={onSortByRice}
          />
        ))}
      </div>
    </div>
  )
}
