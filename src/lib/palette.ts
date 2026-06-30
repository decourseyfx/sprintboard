// Curated, high-contrast palette. Colours are mid-saturation so white text reads
// on them and no card is washed-out pale. New features get the colour that is
// "most distant" from colours already in use, so the board stays legible from a
// distance — a random *feel* without clashing or repeating neighbours.

// Every colour is dark enough that white text on it meets WCAG AA contrast
// (>= 4.5:1), so feature card labels stay readable in white on all of them.
export const PALETTE = [
  '#b03a2e', // red
  '#1e8449', // green
  '#2471a3', // blue
  '#b34700', // orange
  '#7d3c98', // purple
  '#117864', // teal
  '#9c640c', // amber
  '#ad1457', // magenta
  '#1f618d', // ocean
  '#7e5109', // brown
  '#5d6d1e', // olive
  '#5b2c6f', // violet
] as const

/**
 * Pick a colour for a new feature: the palette entry used least so far, breaking
 * ties by palette order. Deterministic (no RNG, which keeps tests/replay stable).
 */
export function pickColor(usedColors: string[]): string {
  const counts = new Map<string, number>(PALETTE.map((c) => [c, 0]))
  for (const c of usedColors) {
    if (counts.has(c)) counts.set(c, (counts.get(c) ?? 0) + 1)
  }
  let best: string = PALETTE[0]
  let bestCount = Infinity
  for (const c of PALETTE) {
    const n = counts.get(c) ?? 0
    if (n < bestCount) {
      bestCount = n
      best = c
    }
  }
  return best
}
