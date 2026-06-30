# SprintBoard

A dead-simple feature & roadmap planner for stakeholders. The 2-week sprint grid is
fixed rails; planning is just dropping coloured cards onto them — so the whole year is
readable at a glance, even from across the room.

- **Drag & drop** features into fixed 2-week sprint columns. Cards live *inside* a sprint,
  so they snap to that exact window — no half-overlapping blocks.
- **Quarter-aware**: a colour-coded Q1–Q4 band spans the sprints, and each feature inherits
  its quarter from the column it sits in (a feature in early July reads as Q3).
- **Monday-aligned sprints**: each sprint runs two working weeks, Mon → Fri (e.g. `Jul 6 – 17`).
- **Paste a Jira epic** to create a feature — see [Jira epics](#paste-a-jira-epic) below.
- **RICE prioritisation**: each card has an editable **R.I.C.E.** score; click a sprint's **⇅ RICE**
  button to rank its cards highest-first (ties broken alphabetically; un-scored cards count as 0).
- **Reorder freely**: drag cards up/down within a sprint to set any order you like; RICE sort is the
  default/reset.
- **Today at a glance**: the sprint containing today is shaded darker with a red accent.
- **Rename inline**: click the ✎ on any card (or double-click a non-linked card) to edit its title.
- **Undo**: a misclick is one **Ctrl/Cmd+Z** (or the Undo button) away.
- **Zoom**: Year / Quarter / Month change column density, same data.
- **Responsive**: horizontal timeline on desktop, a vertical stack on phones with touch-drag.
- **Accessible colours**: feature colours are auto-assigned from a palette tuned so the white
  card text always meets WCAG AA contrast; the quarter band uses darker tones with white text.
- **Zero backend**: data lives in the browser; share via export or a snapshot link.

## Everyday use

| Action | How |
|--------|-----|
| Add a feature | Type a title in the top box and press **Add** / Enter |
| Add from Jira | Paste an epic into the same box (see below) |
| Schedule it | Drag the card from the Backlog onto a sprint — it snaps into that 2-week window |
| Reschedule / unschedule | Drag between sprints, or back to the Backlog |
| Reorder within a sprint | Drag a card onto another card to drop it above; drop in the empty area to send it to the bottom |
| Set priority | Type a number in the card's **R.I.C.E.** field (default 0) |
| Rank by priority | Click a sprint's **⇅ RICE** button — sorts highest-first, ties alphabetical |
| Rename | Click the **✎** on the card (or double-click a non-linked card), edit, Enter (Esc cancels) |
| Open the Jira epic | Click a linked card's title (opens in a new tab) |
| Delete | Click the **×** on the card |
| Undo | **Ctrl/Cmd+Z** or the **↶ Undo** button (last ~50 changes) |
| Change zoom | **Year / Quarter / Month** in the toolbar |

## Quick start

```bash
cd sprintboard
npm install
npm run dev      # http://localhost:5174
```

## Build & deploy

```bash
npm run build       # type-checks, then emits a single self-contained dist/index.html
npm run build:open  # build, then open dist/index.html in your default browser
npm run preview     # serve the production build locally
```

The build inlines all JS and CSS into **one `dist/index.html`** (~65 KB gzipped) via
[`vite-plugin-singlefile`](https://github.com/richardtallent/vite-plugin-singlefile) — no
`assets/` folder, nothing external to load. You can:

- **Double-click it** to open straight from disk (`file://`) — it just works, no server. Handy
  for emailing the file around or dropping it on a shared drive.
- **Host it** on any static host (Netlify, Vercel, GitHub Pages, S3, internal nginx) and share
  the link.

(`localStorage` and the snapshot-link sharing both work from `file://` too.)

## How it works

### Sprints
Sprints are **derived from the calendar**, never stored, so the grid can't drift. The generator
([`src/lib/sprints.ts`](src/lib/sprints.ts)) anchors to the first Monday of the year and steps
every 14 days; each sprint is displayed as its two working weeks (Mon → second Fri). A sprint's
quarter comes from its **start date**, which keeps it deterministic when a block straddles a
quarter boundary.

### Paste a Jira epic
Paste into the **"New feature… or paste a Jira epic"** box. SprintBoard recognises the common
clipboard shapes and converts them to a feature ([`src/lib/jira.ts`](src/lib/jira.ts)):

| You paste | Result |
|-----------|--------|
| Smart link with title (`MLI-241 New Backend` + URL) | name **New Backend**, key `MLI-241`, linked |
| `[MLI-309] Payments rework - Jira` | name **Payments rework**, key `MLI-309` (suffix stripped) |
| Just a browse URL / key, no title | shows **MLI-555** as the name (no title was on the clipboard) |

The card shows the **epic name as the headline** with the key as a small label above it. When a
URL is present the card is a link that opens the epic in a **new tab**; the card still drags and
snaps like any other (plain click opens Jira, drag moves it, double-click renames).

> **Getting the name:** SprintBoard can only show the epic name if it's actually on the clipboard.
> Jira's **"Copy link"** button typically copies *only the URL* (no title), so the card shows the
> key alone — there's nothing for a static app to read a name from. To get the name, either copy
> the epic **from the issue/board view** (which includes the title), or just click the **✎** on the
> card and type it (Undo has your back).

### Sharing (no backend)
- **Export / Import** a roadmap as a JSON file.
- **Copy link** encodes the whole board into the URL hash; opening that link in another browser
  reproduces the board (and then cleans the hash, so later refreshes use stored data).

Each visitor's edits live in their own browser (`localStorage`). For a single live shared board,
see the upgrade path below.

## Architecture & the backend upgrade path

The app is **static-first by design, but built to grow a backend without a rewrite.** Every read
and write goes through one module — [`src/store/store.ts`](src/store/store.ts) — and nothing else
in the app touches storage:

```ts
loadRoadmap()          saveFeature(f)        deleteFeature(id)
moveFeature(id, spr)   replaceRoadmap(r)     subscribe(onChange) // no-op today
```

Two choices make the swap cheap:

1. **Every function is `async`** even though `localStorage` is synchronous, so a network
   implementation drops in with identical signatures.
2. **`subscribe()` exists but is a no-op.** When a backend lands it starts pushing other users'
   edits in, and the UI re-render path is already wired to it.

To add a live shared board later (e.g. Supabase/Firebase), reimplement **only `store.ts`** and add
a login gate — no changes to the drag-and-drop, layout, zoom, or sprint logic.

## Project layout

```
src/
  App.tsx                 state, DnD context, persistence wiring
  lib/
    sprints.ts            calendar → Monday-aligned 2-week sprints + quarter
    palette.ts            distinct colour assignment
    jira.ts               parse a pasted Jira epic
    share.ts              JSON export/import + snapshot link
  store/
    types.ts              Feature / Sprint / Roadmap
    store.ts              THE repository — the only module that knows where data lives
  components/
    Toolbar.tsx           add / paste / zoom / share
    TimelineGrid.tsx      quarter band + sprint track
    SprintColumn.tsx      droppable sprint
    FeatureCard.tsx       draggable card (+ Jira link)
    BacklogTray.tsx       unscheduled features
```

## Tech

Vite · React · TypeScript · [@dnd-kit](https://dndkit.com) (pointer/touch drag, one code path
for mouse and mobile). No other runtime dependencies.
