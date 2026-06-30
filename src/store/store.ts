// ============================================================================
// THE REPOSITORY — the ONLY module that knows where roadmap data lives.
//
// The rest of the app codes against these functions and never touches storage
// directly. To add a hosted backend later (live shared board), reimplement THIS
// FILE against Supabase/Firebase — every call site stays unchanged.
//
// Two deliberate choices keep that swap cheap:
//   1. Every function is async, even though localStorage is synchronous, so the
//      network version drops in with identical signatures.
//   2. subscribe() exists but is a no-op today. When a backend arrives it pushes
//      other users' edits in, and the UI re-render path is already wired to it.
// ============================================================================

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
  // Notify in-app subscribers. (A backend version would instead receive these
  // from a realtime channel; the local version emits its own writes so the API
  // surface is identical.)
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
 * Subscribe to roadmap changes. Returns an unsubscribe function.
 * Today this only fires for writes made in this tab; the signature is what
 * matters — a backend implementation will broadcast remote edits through it.
 */
export function subscribe(onChange: Listener): () => void {
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
  }
}
