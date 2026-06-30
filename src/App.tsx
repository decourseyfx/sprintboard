import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import type { Feature, Roadmap } from './store/types'
import {
  loadRoadmap,
  saveFeature,
  deleteFeature,
  replaceRoadmap,
  subscribe,
  isShared,
} from './store/store'
import { generateSprints, sprintIndexForDate } from './lib/sprints'
import { pickColor } from './lib/palette'
import { decodeRoadmapFromHash } from './lib/share'
import type { JiraEpic } from './lib/jira'
import { Toolbar, type Zoom } from './components/Toolbar'
import { TimelineGrid } from './components/TimelineGrid'
import { BacklogTray } from './components/BacklogTray'
import { CardBody } from './components/FeatureCard'

const COL_WIDTH: Record<Zoom, number> = { annual: 84, quarter: 156, month: 264 }

// Current year drives the whole grid. (Today's date is read once at startup.)
const YEAR = new Date().getFullYear()

export default function App() {
  const [features, setFeatures] = useState<Feature[]>([])
  const [zoom, setZoom] = useState<Zoom>('quarter')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isNarrow, setIsNarrow] = useState(
    () => window.matchMedia('(max-width: 720px)').matches,
  )

  const sprints = useMemo(() => generateSprints(YEAR), [])
  const todayIndex = useMemo(() => sprintIndexForDate(sprints, new Date()), [sprints])
  const roadmap: Roadmap = useMemo(() => ({ features }), [features])

  // Undo: snapshot the roadmap before each change, restore on undo (Ctrl/Cmd+Z).
  const historyRef = useRef<Roadmap[]>([])
  const [canUndo, setCanUndo] = useState(false)

  const snapshot = () => {
    historyRef.current.push({ features: features.map((f) => ({ ...f })) })
    if (historyRef.current.length > 50) historyRef.current.shift()
    setCanUndo(true)
  }

  const undo = useCallback(() => {
    const prev = historyRef.current.pop()
    setCanUndo(historyRef.current.length > 0)
    if (prev) void replaceRoadmap(prev)
  }, [])

  // Pointer sensor with a small activation distance so clicking the delete
  // button (or a quick tap) doesn't start a drag. Pointer events cover touch
  // too, so this one sensor works on mobile.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  // Load once: a snapshot link in the URL hash wins over stored data.
  useEffect(() => {
    const fromHash = decodeRoadmapFromHash(window.location.hash)
    const init = async () => {
      if (fromHash) {
        await replaceRoadmap(fromHash)
        history.replaceState(null, '', window.location.pathname + window.location.search)
      }
      const r = await loadRoadmap()
      setFeatures(r.features)
    }
    void init()
    // The repository pushes every write back through subscribe — this is the
    // single source of truth for UI state, and the seam a backend plugs into.
    return subscribe((r) => setFeatures([...r.features]))
  }, [])

  // Track viewport for the horizontal↔vertical layout switch.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px)')
    const onChange = () => setIsNarrow(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const addFeature = (title: string) => {
    snapshot()
    const feature: Feature = {
      id: crypto.randomUUID(),
      title,
      color: pickColor(features.map((f) => f.color)),
      sprintId: null,
    }
    void saveFeature(feature)
  }

  const addJiraFeature = (epic: JiraEpic) => {
    snapshot()
    const feature: Feature = {
      id: crypto.randomUUID(),
      title: epic.summary,
      color: pickColor(features.map((f) => f.color)),
      sprintId: null,
      jiraKey: epic.key,
      jiraUrl: epic.url ?? undefined,
    }
    void saveFeature(feature)
  }

  const removeFeature = (id: string) => {
    snapshot()
    void deleteFeature(id)
  }

  const renameFeature = (id: string, title: string) => {
    const f = features.find((x) => x.id === id)
    if (!f) return
    snapshot()
    void saveFeature({ ...f, title })
  }

  const importRoadmap = (r: Roadmap) => {
    snapshot()
    void replaceRoadmap(r)
  }

  const setRice = (id: string, rice: number) => {
    const f = features.find((x) => x.id === id)
    if (!f || (f.rice ?? 0) === rice) return
    void saveFeature({ ...f, rice }) // no history snapshot — it's directly re-editable
  }

  // Default ranking: highest RICE on top; ties broken alphabetically by name.
  const nameOf = (f: Feature) => (f.title || f.jiraKey || '').toLowerCase()
  const byRice = (a: Feature, b: Feature) =>
    (b.rice ?? 0) - (a.rice ?? 0) || nameOf(a).localeCompare(nameOf(b))

  // Re-sort one sprint's cards by RICE, keeping every other card in place.
  const sortSprintByRice = (sprintId: string) => {
    const list = features.map((f) => ({ ...f }))
    const positions: number[] = []
    const group: Feature[] = []
    list.forEach((f, i) => {
      if (f.sprintId === sprintId) {
        positions.push(i)
        group.push(f)
      }
    })
    if (group.length < 2) return
    const sorted = [...group].sort(byRice)
    if (sorted.every((f, i) => f.id === group[i].id)) return // already sorted
    snapshot()
    positions.forEach((pos, k) => (list[pos] = sorted[k]))
    void replaceRoadmap({ features: list })
  }

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id))

  // Reorder the flat features array. The array order IS the vertical order within
  // each sprint (we filter by sprint, preserving order). Dropping onto a card
  // inserts before it; dropping onto a container's tail appends to that container.
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = e
    if (!over) return
    const activeId = String(active.id)
    const overId = String(over.id)
    if (activeId === overId) return

    const list = features.map((f) => ({ ...f }))
    const ai = list.findIndex((f) => f.id === activeId)
    if (ai < 0) return
    const [moved] = list.splice(ai, 1)

    const overFeature = list.find((f) => f.id === overId)
    let targetSprint: string | null
    let insertIndex: number
    if (overFeature) {
      targetSprint = overFeature.sprintId
      insertIndex = list.findIndex((f) => f.id === overId) // insert before it
    } else {
      targetSprint = overId === 'backlog' ? null : overId
      const lastIdx = list.reduce((acc, f, i) => (f.sprintId === targetSprint ? i : acc), -1)
      insertIndex = lastIdx >= 0 ? lastIdx + 1 : list.length // append to that container
    }

    const changedContainer = moved.sprintId !== targetSprint
    moved.sprintId = targetSprint
    list.splice(insertIndex, 0, moved)

    const noChange = !changedContainer && list.every((f, i) => f.id === features[i].id)
    if (noChange) return
    snapshot()
    void replaceRoadmap({ features: list })
  }

  // Ctrl/Cmd+Z anywhere undoes the last change.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo])

  const activeFeature = features.find((f) => f.id === activeId) ?? null
  const layout = isNarrow ? 'vertical' : 'horizontal'

  return (
    <div className={`app zoom-${zoom}`} style={{ ['--col-width' as string]: `${COL_WIDTH[zoom]}px` }}>
      <Toolbar
        zoom={zoom}
        onZoom={setZoom}
        roadmap={roadmap}
        onAdd={addFeature}
        onAddJira={addJiraFeature}
        onImport={importRoadmap}
        onUndo={undo}
        canUndo={canUndo}
        shared={isShared}
      />
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <BacklogTray
          features={features.filter((f) => f.sprintId === null)}
          onDelete={removeFeature}
          onRename={renameFeature}
          onRice={setRice}
        />
        <div className="board">
          <TimelineGrid
            sprints={sprints}
            features={features}
            todayIndex={todayIndex}
            layout={layout}
            onDelete={removeFeature}
            onRename={renameFeature}
            onRice={setRice}
            onSortByRice={sortSprintByRice}
          />
        </div>
        <DragOverlay dropAnimation={null}>
          {activeFeature ? <CardBody feature={activeFeature} dragging /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  )
}
