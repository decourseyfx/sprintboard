// ============================================================================
// THE REPOSITORY — the ONLY module the app imports for persistence.
//
// It dispatches to one of two interchangeable backends, chosen once at startup:
//   - supabaseStore: a shared live board (when VITE_SUPABASE_* env vars are set)
//   - localStore:    per-browser localStorage (the default / offline fallback)
//
// Both expose the identical async function surface, so nothing else in the app
// changes regardless of which is active. This is the seam the whole design was
// built around.
// ============================================================================

import * as local from './localStore'
import * as supa from './supabaseStore'

const impl = supa.isSupabaseConfigured ? supa : local

/** True when the shared (Supabase) backend is active; used for the UI badge. */
export const isShared = supa.isSupabaseConfigured

export const loadRoadmap = impl.loadRoadmap
export const saveFeature = impl.saveFeature
export const deleteFeature = impl.deleteFeature
export const moveFeature = impl.moveFeature
export const replaceRoadmap = impl.replaceRoadmap
export const subscribe = impl.subscribe
export const verifyEditPassword = impl.verifyEditPassword
