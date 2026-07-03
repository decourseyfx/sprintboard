// localStorage repository — the default backend when no hosted DB is configured.
// Each browser keeps its own board. Same function surface as the Supabase store
// (see supabaseStore.ts); store.ts picks one at startup.

import type { Feature, Roadmap } from './types'

const STORAGE_KEY = 'sprintboard:v1'

const EMPTY: Roadmap = { features: [] }

function read(): Roadmap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...EMPTY }
    const parsed = JSON.parse(raw) as Roadmap
    if (!parsed || !Array.isArray(parsed.features)) return { ...EMPTY }
    return parsed
  } catch {
    return { ...EMPTY }
  }
}

type Listener = (r: Roadmap) => void
const listeners = new Set<Listener>()

function write(roadmap: Roadmap): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(roadmap))
  for (const fn of listeners) fn(roadmap)
}

export async function loadRoadmap(): Promise<Roadmap> {
  return read()
}

export async function saveFeature(feature: Feature): Promise<void> {
  const roadmap = read()
  const idx = roadmap.features.findIndex((f) => f.id === feature.id)
  if (idx >= 0) roadmap.features[idx] = feature
  else roadmap.features.push(feature)
  write(roadmap)
}

export async function deleteFeature(id: string): Promise<void> {
  const roadmap = read()
  roadmap.features = roadmap.features.filter((f) => f.id !== id)
  write(roadmap)
}

export async function moveFeature(id: string, sprintId: string | null): Promise<void> {
  const roadmap = read()
  const feature = roadmap.features.find((f) => f.id === id)
  if (!feature) return
  feature.sprintId = sprintId
  write(roadmap)
}

/** Replace the entire roadmap (used by JSON import / snapshot-link restore). */
export async function replaceRoadmap(roadmap: Roadmap): Promise<void> {
  write(roadmap)
}

/**
 * Verify the edit-mode password. In local (offline) mode there's no server, so
 * we compare against the build-time VITE_EDIT_PASSWORD env var. If it's unset,
 * the gate falls back to "edit" so the modal is still testable in local dev.
 * (The real gate is the server-verified one in supabaseStore.ts.)
 */
export async function verifyEditPassword(candidate: string): Promise<boolean> {
  const expected = import.meta.env.VITE_EDIT_PASSWORD ?? 'edit'
  return candidate === expected
}

/** Subscribe to roadmap changes; only fires for writes in this tab. */
export function subscribe(onChange: Listener): () => void {
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
  }
}
