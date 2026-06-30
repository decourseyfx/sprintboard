import type { Roadmap } from '../store/types'

// Zero-backend sharing. Two mechanisms:
//   - JSON export/import: a file you can send anyone.
//   - Snapshot link: the whole board base64-encoded into the URL hash, so a
//     single link reproduces the board in someone else's browser.
// When a real backend lands, a server-side share link replaces the hash; the
// import path (replaceRoadmap) stays the same.

function toBase64(s: string): string {
  // Handle UTF-8 (feature titles may contain non-ASCII) before btoa.
  return btoa(unescape(encodeURIComponent(s)))
}

function fromBase64(s: string): string {
  return decodeURIComponent(escape(atob(s)))
}

export function encodeRoadmapToHash(roadmap: Roadmap): string {
  return 'r=' + toBase64(JSON.stringify(roadmap))
}

export function decodeRoadmapFromHash(hash: string): Roadmap | null {
  const m = hash.replace(/^#/, '').match(/(?:^|&)r=([^&]+)/)
  if (!m) return null
  try {
    const parsed = JSON.parse(fromBase64(m[1])) as Roadmap
    if (parsed && Array.isArray(parsed.features)) return parsed
    return null
  } catch {
    return null
  }
}

export function buildSnapshotLink(roadmap: Roadmap): string {
  const base = window.location.href.split('#')[0]
  return `${base}#${encodeRoadmapToHash(roadmap)}`
}

export function downloadJson(roadmap: Roadmap): void {
  const blob = new Blob([JSON.stringify(roadmap, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'sprintboard-roadmap.json'
  a.click()
  URL.revokeObjectURL(url)
}

export function parseImportedJson(text: string): Roadmap | null {
  try {
    const parsed = JSON.parse(text) as Roadmap
    if (parsed && Array.isArray(parsed.features)) return parsed
    return null
  } catch {
    return null
  }
}
