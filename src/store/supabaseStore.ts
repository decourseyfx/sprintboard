// Supabase repository — one shared live board for everyone.
//
// The whole roadmap is stored as a single JSONB row (id = 'main'), mirroring the
// localStorage document model so ordering, RICE, and Jira fields all round-trip
// for free. Writes upsert the full document (last-write-wins, which is fine for a
// small stakeholder group), and Postgres realtime pushes every change to all
// connected clients through subscribe().
//
// Same function surface as localStore.ts. Activated automatically when the
// VITE_SUPABASE_* env vars are present (see store.ts).

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Feature, Roadmap } from './types'

// Tolerate the common mistake of pasting a REST endpoint URL (…/rest/v1) or a
// trailing slash into VITE_SUPABASE_URL. The client wants the bare project URL
// (https://<ref>.supabase.co); anything extra makes every call resolve to an
// invalid doubled path and breaks realtime.
function normalizeSupabaseUrl(raw?: string): string | undefined {
  if (!raw) return raw
  return raw
    .trim()
    .replace(/\/+$/, '') // drop trailing slashes
    .replace(/\/rest\/v1$/i, '') // drop an accidental REST suffix
    .replace(/\/+$/, '')
}

const URL = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL)
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** True when both env vars are set, so store.ts knows to use this backend. */
export const isSupabaseConfigured = Boolean(URL && ANON)

const TABLE = 'roadmaps'
const ROW_ID = 'main'
const EMPTY: Roadmap = { features: [] }

let client: SupabaseClient | null = null
function db(): SupabaseClient {
  if (!client) client = createClient(URL!, ANON!)
  return client
}

// In-memory mirror of the shared board, kept current by loadRoadmap() and by the
// realtime channel. Mutations apply here, then upsert the whole document.
let cache: Roadmap = { ...EMPTY }

type Listener = (r: Roadmap) => void
const listeners = new Set<Listener>()
function emit(): void {
  for (const fn of listeners) fn(cache)
}

async function persist(): Promise<void> {
  emit() // optimistic: update this client's UI immediately
  const { error } = await db()
    .from(TABLE)
    .upsert({ id: ROW_ID, data: cache, updated_at: new Date().toISOString() })
  if (error) console.error('SprintBoard: save failed —', error.message)
}

export async function loadRoadmap(): Promise<Roadmap> {
  const { data, error } = await db().from(TABLE).select('data').eq('id', ROW_ID).maybeSingle()
  if (error) {
    console.error('SprintBoard: load failed —', error.message)
    return { ...cache }
  }
  cache = (data?.data as Roadmap) ?? { ...EMPTY }
  if (!data) {
    // First run: create the shared row so realtime has something to track.
    await db().from(TABLE).upsert({ id: ROW_ID, data: cache })
  }
  return cache
}

export async function saveFeature(feature: Feature): Promise<void> {
  const features = [...cache.features]
  const idx = features.findIndex((f) => f.id === feature.id)
  if (idx >= 0) features[idx] = feature
  else features.push(feature)
  cache = { features }
  await persist()
}

export async function deleteFeature(id: string): Promise<void> {
  cache = { features: cache.features.filter((f) => f.id !== id) }
  await persist()
}

export async function moveFeature(id: string, sprintId: string | null): Promise<void> {
  cache = { features: cache.features.map((f) => (f.id === id ? { ...f, sprintId } : f)) }
  await persist()
}

export async function replaceRoadmap(roadmap: Roadmap): Promise<void> {
  cache = { features: roadmap.features.map((f) => ({ ...f })) }
  await persist()
}

/**
 * Verify the edit-mode password against the server. The plaintext is sent to a
 * SECURITY DEFINER RPC (verify_edit_password) that compares it to the bcrypt
 * hash in app_settings and returns only a boolean — the hash never reaches the
 * client. See supabase/schema.sql. A network/RPC error fails closed (false).
 */
export async function verifyEditPassword(candidate: string): Promise<boolean> {
  const { data, error } = await db().rpc('verify_edit_password', { candidate })
  if (error) {
    console.error('SprintBoard: password check failed —', error.message)
    return false
  }
  return data === true
}

let channelOpen = false
function ensureRealtime(): void {
  if (channelOpen) return
  channelOpen = true
  db()
    .channel('roadmap-main')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLE, filter: `id=eq.${ROW_ID}` },
      (payload) => {
        const next = (payload.new as { data?: Roadmap } | null)?.data
        if (next) {
          cache = next
          emit() // a teammate's edit just arrived — re-render
        }
      },
    )
    .subscribe()
}

export function subscribe(onChange: Listener): () => void {
  listeners.add(onChange)
  ensureRealtime()
  return () => {
    listeners.delete(onChange)
  }
}
