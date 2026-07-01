import { useDroppable } from '@dnd-kit/core'
import type { Feature } from '../store/types'
import { FeatureCard } from './FeatureCard'

// Drop target for the backlog. As with sprints, dropping on this tail appends to
// the backlog; dropping on a card inserts before it.
function BacklogTail({ disabled }: { disabled?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'backlog', disabled })
  return <div ref={setNodeRef} className={'backlog__tail' + (isOver ? ' backlog__tail--over' : '')} />
}

// Holding area for unscheduled features (sprintId === null). New features are
// born here before being dragged onto a sprint, and can be dragged back here.
export function BacklogTray({
  features,
  editable,
  onJumpToToday,
  canJumpToToday,
  onDelete,
  onRename,
  onRice,
}: {
  features: Feature[]
  editable: boolean
  onJumpToToday: () => void
  canJumpToToday: boolean
  onDelete: (id: string) => void
  onRename: (id: string, title: string) => void
  onRice: (id: string, rice: number) => void
}) {
  return (
    <div className="backlog">
      <div className="backlog__label">Backlog</div>
      <button
        className="btn backlog__jump"
        onClick={onJumpToToday}
        disabled={!canJumpToToday}
        title={
          canJumpToToday
            ? 'Scroll to the current sprint'
            : 'No current sprint in this year'
        }
      >
        Jump to current sprint
      </button>
      <div className="backlog__body">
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
        <BacklogTail disabled={!editable} />
      </div>
    </div>
  )
}
