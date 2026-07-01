import { useRef, useState } from 'react'
import type { Roadmap } from '../store/types'
import { buildSnapshotLink, downloadJson, parseImportedJson } from '../lib/share'
import { parseJiraEpic, type JiraEpic } from '../lib/jira'

export type Zoom = 'annual' | 'quarter' | 'month'

const ZOOMS: { key: Zoom; label: string }[] = [
  { key: 'annual', label: 'Year' },
  { key: 'quarter', label: 'Quarter' },
  { key: 'month', label: 'Month' },
]

export function Toolbar({
  zoom,
  onZoom,
  roadmap,
  onAdd,
  onAddJira,
  onImport,
  onUndo,
  canUndo,
  shared,
  editable,
  onToggleMode,
}: {
  zoom: Zoom
  onZoom: (z: Zoom) => void
  roadmap: Roadmap
  onAdd: (title: string) => void
  onAddJira: (epic: JiraEpic) => void
  onImport: (r: Roadmap) => void
  onUndo: () => void
  canUndo: boolean
  shared: boolean
  editable: boolean
  onToggleMode: () => void
}) {
  const [title, setTitle] = useState('')
  const [copied, setCopied] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const submit = () => {
    const t = title.trim()
    if (!t) return
    onAdd(t)
    setTitle('')
  }

  // If the clipboard holds a Jira epic, convert it to a feature instead of
  // pasting raw text into the input.
  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const epic = parseJiraEpic(
      e.clipboardData.getData('text/plain'),
      e.clipboardData.getData('text/html'),
    )
    if (epic) {
      e.preventDefault()
      onAddJira(epic)
      setTitle('')
    }
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(buildSnapshotLink(roadmap))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard may be blocked (e.g. non-secure context); fall back to prompt.
      window.prompt('Copy this snapshot link:', buildSnapshotLink(roadmap))
    }
  }

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    file.text().then((text) => {
      const r = parseImportedJson(text)
      if (r) onImport(r)
      else window.alert('That file is not a valid SprintBoard export.')
    })
    e.target.value = ''
  }

  return (
    <header className="toolbar">
      <div className="toolbar__brand">
        <span className="toolbar__logo">▦</span> SprintBoard
        <span
          className={'toolbar__mode' + (shared ? ' toolbar__mode--shared' : '')}
          title={
            shared
              ? 'Live shared board — everyone with the link sees the same data'
              : 'Local board — saved in this browser only'
          }
        >
          {shared ? '● Live shared' : 'Local'}
        </span>
      </div>

      <button
        className={'btn btn--mode' + (editable ? '' : ' btn--mode-view')}
        onClick={onToggleMode}
        aria-pressed={!editable}
        title={
          editable
            ? 'Currently editing — click to switch to read-only view mode'
            : 'Read-only view mode — click to switch back to edit mode'
        }
      >
        {editable ? '✎ Edit mode' : '👁 View mode'}
      </button>

      {editable && (
        <div className="toolbar__add">
          <input
            className="toolbar__input"
            placeholder="New feature… or paste a Jira epic"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            onPaste={onPaste}
          />
          <button className="btn btn--primary" onClick={submit}>
            Add
          </button>
        </div>
      )}

      <div className="seg" role="group" aria-label="Zoom level">
        {ZOOMS.map((z) => (
          <button
            key={z.key}
            className={'seg__btn' + (zoom === z.key ? ' seg__btn--on' : '')}
            onClick={() => onZoom(z.key)}
          >
            {z.label}
          </button>
        ))}
      </div>

      <div className="toolbar__share">
        <button className="btn" onClick={onUndo} disabled={!canUndo || !editable} title="Undo (Ctrl+Z)">
          ↶ Undo
        </button>
        <button className="btn" onClick={copyLink}>
          {copied ? 'Copied!' : 'Copy link'}
        </button>
        <button className="btn" onClick={() => downloadJson(roadmap)}>
          Export
        </button>
        <button
          className="btn"
          onClick={() => fileRef.current?.click()}
          disabled={!editable}
          title={editable ? 'Import a SprintBoard JSON export' : 'Switch to edit mode to import'}
        >
          Import
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={onFile}
        />
      </div>
    </header>
  )
}
