import { useState } from 'react'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import type { Feature } from '../store/types'

// Presentational card body — also rendered inside the DragOverlay, so it has no
// drag wiring of its own. Editing / delete / RICE editing are enabled only when
// the matching callbacks are passed (i.e. for live cards, not the drag overlay).
export function CardBody({
  feature,
  onDelete,
  onRename,
  onRice,
  dragging,
}: {
  feature: Feature
  onDelete?: (id: string) => void
  onRename?: (id: string, title: string) => void
  onRice?: (id: string, rice: number) => void
  dragging?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(feature.title)

  // Name = the epic summary. If it's missing, fall back to the key so the card
  // is never blank — the key then acts as the headline (no duplicate label).
  const hasName = feature.title.trim().length > 0
  const name = hasName ? feature.title : feature.jiraKey ?? ''
  const rice = feature.rice ?? 0

  const commit = () => {
    setEditing(false)
    const next = draft.trim()
    if (onRename && next && next !== feature.title) onRename(feature.id, next)
    else setDraft(feature.title)
  }

  const startEdit = () => {
    if (!onRename) return
    setDraft(feature.title)
    setEditing(true)
  }

  // Don't let a control's pointer-press start a drag on the card.
  const stop = (e: React.PointerEvent) => e.stopPropagation()

  // Meta line: epic key • R.I.C.E. <score>, all at the small key font size.
  const meta = (
    <div className="card__meta">
      {feature.jiraKey && hasName && (
        <>
          <span className="card__key">{feature.jiraKey}</span>
          <span className="card__dot">•</span>
        </>
      )}
      <span className="card__rice-label">R.I.C.E.</span>
      {onRice ? (
        <input
          className="card__rice"
          type="number"
          aria-label={`RICE score for ${name}`}
          value={rice}
          onPointerDown={stop}
          onClick={(e) => e.stopPropagation()}
          onFocus={(e) => e.target.select()}
          onChange={(e) => onRice(feature.id, e.target.value === '' ? 0 : Number(e.target.value))}
        />
      ) : (
        <span className="card__rice card__rice--static">{rice}</span>
      )}
    </div>
  )

  const inner = (
    <>
      {meta}
      <span className="card__name">{name}</span>
    </>
  )

  return (
    <div
      className={'card' + (dragging ? ' card--dragging' : '')}
      style={{ background: feature.color }}
    >
      {editing ? (
        <input
          className="card__edit"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onPointerDown={stop}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') {
              setDraft(feature.title)
              setEditing(false)
            }
          }}
        />
      ) : (
        <>
          {feature.jiraUrl ? (
            <a
              className="card__title card__title--link"
              href={feature.jiraUrl}
              target="_blank"
              rel="noopener noreferrer"
              draggable={false}
            >
              {inner}
            </a>
          ) : (
            <span className="card__title" onDoubleClick={startEdit}>
              {inner}
            </span>
          )}
          <div className="card__btns">
            {onRename && (
              <button
                className="card__btn"
                aria-label={`Rename ${name}`}
                title="Rename"
                onPointerDown={stop}
                onClick={startEdit}
              >
                ✎
              </button>
            )}
            {onDelete && (
              <button
                className="card__btn card__btn--del"
                aria-label={`Delete ${name}`}
                title="Delete"
                onPointerDown={stop}
                onClick={() => onDelete(feature.id)}
              >
                ×
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export function FeatureCard({
  feature,
  editable,
  onDelete,
  onRename,
  onRice,
}: {
  feature: Feature
  editable: boolean
  onDelete: (id: string) => void
  onRename: (id: string, title: string) => void
  onRice: (id: string, rice: number) => void
}) {
  // The card is both draggable (you can pick it up) and droppable (you can drop
  // another card onto it to insert before it) — merge both refs onto one node.
  // In read-only view mode both are disabled, and we withhold the edit callbacks
  // so CardBody hides the ✎ / × buttons and renders the RICE score as static text.
  const { attributes, listeners, setNodeRef: setDrag, isDragging } = useDraggable({
    id: feature.id,
    disabled: !editable,
  })
  const { setNodeRef: setDrop, isOver } = useDroppable({ id: feature.id, disabled: !editable })
  const setRef = (node: HTMLElement | null) => {
    setDrag(node)
    setDrop(node)
  }
  const dragProps = editable ? { ...listeners, ...attributes } : {}
  return (
    <div
      ref={setRef}
      className={
        'card-wrap' +
        (editable ? '' : ' card-wrap--static') +
        (isOver && !isDragging ? ' card-wrap--over' : '')
      }
      style={{ opacity: isDragging ? 0.35 : 1 }}
      {...dragProps}
    >
      <CardBody
        feature={feature}
        onDelete={editable ? onDelete : undefined}
        onRename={editable ? onRename : undefined}
        onRice={editable ? onRice : undefined}
      />
    </div>
  )
}
