import { useDroppable } from '@dnd-kit/core'
import type { Feature, Sprint } from '../store/types'
import { sprintDateLabel } from '../lib/sprints'
import { FeatureCard } from './FeatureCard'

// Droppable "tail" filling the empty space below the cards. Dropping here (or on
// an empty column) appends to this sprint; dropping on a card inserts before it.
// This is the only sprint-level drop target, so there's no nested-droppable
// ambiguity with the cards.
function SprintTail({ id, disabled }: { id: string; disabled?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled })
  return <div ref={setNodeRef} className={'sprint__tail' + (isOver ? ' sprint__tail--over' : '')} />
}

// Cards live INSIDE the column, so a feature can never sit half-in / half-out —
// they always belong to this exact 2-week window.
export function SprintColumn({
  sprint,
  features,
  isToday,
  editable,
  onDelete,
  onRename,
  onRice,
  onSortByRice,
}: {
  sprint: Sprint
  features: Feature[]
  isToday: boolean
  editable: boolean
  onDelete: (id: string) => void
  onRename: (id: string, title: string) => void
  onRice: (id: string, rice: number) => void
  onSortByRice: (sprintId: string) => void
}) {
  const className =
    'sprint' +
    ` sprint--q${sprint.quarter}` +
    (isToday ? ' sprint--today' : '') +
    (features.length >= 3 ? ' sprint--full' : '')

  return (
    <div className={className} id={isToday ? 'sprint-today' : undefined}>
      <div className="sprint__head">
        <span className="sprint__dates">{sprintDateLabel(sprint)}</span>
        <span className="sprint__q">Q{sprint.quarter}</span>
        {isToday && <span className="sprint__today-badge">Today</span>}
        {editable && (
          <button
            className="sprint__sort"
            title="Sort cards by RICE (highest first)"
            aria-label={`Sort ${sprintDateLabel(sprint)} by RICE`}
            onClick={() => onSortByRice(sprint.id)}
            disabled={features.length < 2}
          >
            ⇅ RICE
          </button>
        )}
      </div>
      <div className="sprint__body">
        {features.map((f) => (
          <FeatureCard
            key={f.id}
            feature={f}
            editable={editable}
            onDelete={onDelete}
            onRename={onRename}
            onRice={onRice}
          />
        ))}
        <SprintTail id={sprint.id} disabled={!editable} />
      </div>
    </div>
  )
}
