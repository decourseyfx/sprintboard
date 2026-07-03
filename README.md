# SprintBoard

A dead-simple feature & roadmap planner for stakeholders. The 2-week sprint grid is **fixed
rails**; planning is just dropping coloured cards onto them — so the whole year is readable at a
glance, even from across the room. Features snap into sprints, inherit their quarter automatically,
and can be prioritised with RICE.

> **Orientation for a new contributor (human or agent):** the entire app is a static
> Vite + React + TypeScript SPA. All persistence is funnelled through one module
> ([`src/store/store.ts`](src/store/store.ts)) that dispatches to either a `localStorage` backend
> or a shared Supabase backend — **nothing else in the app touches storage**. If you only read one
> thing before changing data flow, read that module and the two it delegates to. The single most
> important invariant: **the order of the `features` array is the vertical display order** within
> each sprint.

---

## Contents
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Feature overview](#feature-overview)
- [Everyday use](#everyday-use)
- [Data model](#data-model)
- [Architecture & persistence](#architecture--persistence)
- [Domain logic](#domain-logic)
- [UI & components](#ui--components)
- [Build (single-file output)](#build-single-file-output)
- [Deploy to Vercel](#deploy-to-vercel)
- [Shared live board (Supabase)](#shared-live-board-supabase)
- [Edit-mode password](#edit-mode-password)
- [Project layout](#project-layout)
- [Known limitations & gotchas](#known-limitations--gotchas)

---

## Tech stack

- **Vite** + **React 18** + **TypeScript** (strict).
- **[@dnd-kit/core](https://dndkit.com)** — drag & drop via Pointer/Touch sensors, so one code path
  works for both mouse and touch (native HTML5 DnD does not work on touch — that's why dnd-kit).
- **[@supabase/supabase-js](https://supabase.com/docs/reference/javascript)** — the optional shared
  backend (Postgres + realtime).
- **[vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile)** — inlines
  the whole build into one `dist/index.html`.

There is no router, no CSS framework, no state library. State lives in `App.tsx`; styling is one
plain stylesheet ([`src/index.css`](src/index.css)).

## Quick start

```bash
cd sprintboard
npm install
npm run dev          # http://localhost:5174

npm run build        # type-check (tsc --noEmit) then emit one static dist/index.html
npm run build:open   # build, then open dist/index.html in the default browser
npm run preview      # serve the production build locally
```

Runs in **local mode** out of the box (per-browser `localStorage`). To make it a shared live board,
set the Supabase env vars — see [Shared live board](#shared-live-board-supabase).

## Feature overview

- **Fixed 2-week sprint grid** for the calendar year; cards live *inside* a sprint, so they snap to
  that exact window — never half-overlapping.
- **Quarter-aware**: a Q1–Q4 band spans the sprints; a feature inherits its quarter from the column
  it sits in (a feature in early July reads as Q3).
- **Monday-aligned sprints** displayed as two working weeks, Mon → Fri (e.g. `Jul 6 – 17`).
- **Jira epic paste** → a feature with the epic key + a new-tab link (details below).
- **RICE prioritisation**: editable score per card; per-sprint **⇅ RICE** button ranks highest-first
  (ties alphabetical; un-scored = 0 = bottom).
- **Manual reorder**: drag cards up/down within a sprint to any order; RICE sort is the reset.
- **Today highlight**: the sprint containing today is shaded darker with a red accent + badge.
- **Jump to current sprint**: a backlog-bar button smooth-scrolls the board to the today column —
  a 1000 ms cubic ease-in, sliding right on desktop / down on mobile (honours
  `prefers-reduced-motion`).
- **Edit / View mode**: a toolbar toggle (any viewer — the board has no roles) flips between the
  editable board and a read-only view mode. **View mode is the default on load**; editing is opt-in.
- **Password-gated editing**: switching *into* edit mode prompts for a password (leaving edit mode is
  instant). A friction gate to stop accidental edits — see [Edit-mode password](#edit-mode-password).
- **Inline rename** (✎ button or double-click), **delete** (×), **Undo** (Ctrl/Cmd+Z, ~50 steps).
- **Zoom**: Year / Quarter / Month change column density (and text clamping); same data.
- **Responsive**: horizontal timeline on desktop, vertical stack on phones with touch-drag.
- **Accessible colours**: palette tuned so white card text always clears WCAG AA contrast; quarter
  band uses darker tones with white text.
- **Sharing**: JSON export/import + a "copy link" that encodes the whole board into the URL hash.
- **Two backends**: per-browser `localStorage` (default) or one shared live Supabase board.

## Everyday use

| Action | How |
|--------|-----|
| Add a feature | Type a title in the top box, press **Add** / Enter |
| Add from Jira | Paste an epic into the same box |
| Schedule it | Drag the card from the Backlog onto a sprint |
| Reschedule / unschedule | Drag between sprints, or back to the Backlog |
| Reorder within a sprint | Drag a card **onto another card** to drop it above; drop in the **empty area** to send it to the bottom |
| Set priority | Type a number in the card's **R.I.C.E.** field (default 0) |
| Rank by priority | Click a sprint's **⇅ RICE** button (highest-first, ties alphabetical) |
| Rename | Click the **✎** (or double-click a non-linked card), edit, Enter (Esc cancels) |
| Open the Jira epic | Click a linked card's title (new tab) |
| Delete | Click the **×** on the card |
| Undo | **Ctrl/Cmd+Z** or the **↶ Undo** button |
| Change zoom | **Year / Quarter / Month** in the toolbar |
| Jump to the current sprint | Click **Jump to current sprint** in the backlog bar |
| Enable editing | Click the toolbar **👁 View mode / ✎ Edit mode** toggle (starts in view mode) |
| Share a snapshot | **Copy link** (URL-hash) or **Export** JSON |

> Editing actions (add, rename, delete, drag, RICE edit/sort, Import, Undo) require **edit mode** —
> the app opens in read-only **view mode** by default.

## Data model

[`src/store/types.ts`](src/store/types.ts):

```ts
interface Feature {
  id: string                       // crypto.randomUUID()
  title: string                    // epic name / free text ("" allowed → key used as headline)
  color: string                    // assigned from the palette
  sprintId: string | null          // which sprint; null = Backlog tray
  rice?: number                    // RICE score; default/undefined treated as 0
  jiraKey?: string                 // e.g. "MLI-241" (shown in the meta line)
  jiraUrl?: string                 // when set, the card title links here (new tab)
}

interface Sprint {                 // DERIVED from the calendar, never stored
  id: string                       // `${year}-S{NN}`, e.g. "2026-S14"
  index: number                    // 0-based position in the year
  start: string                    // ISO date, Monday
  end: string                      // ISO date, the displayed Friday (start + 11 days)
  quarter: 1 | 2 | 3 | 4
}

interface Roadmap { features: Feature[] }   // the entire persisted state
```

**Key invariant:** the order of `features` in the array **is** the vertical display order. A sprint
column renders `features.filter(f => f.sprintId === sprintId)`, which preserves array order. There
is no separate `order` field — reordering and RICE-sorting both reorder the array itself.

## Architecture & persistence

### The dispatcher
[`src/store/store.ts`](src/store/store.ts) is the only persistence module the app imports. At
startup it picks a backend and re-exports its functions:

```ts
const impl = supa.isSupabaseConfigured ? supa : local
export const isShared = supa.isSupabaseConfigured   // drives the toolbar mode badge
export const { loadRoadmap, saveFeature, deleteFeature, moveFeature, replaceRoadmap, subscribe } = impl
```

Both backends expose the identical async surface, so the rest of the app is backend-agnostic:

```ts
loadRoadmap(): Promise<Roadmap>
saveFeature(f: Feature): Promise<void>           // upsert one feature (used by add / rename / RICE edit)
deleteFeature(id): Promise<void>
moveFeature(id, sprintId): Promise<void>         // exists for completeness; App reorders via replaceRoadmap
replaceRoadmap(r: Roadmap): Promise<void>        // whole-board write (reorder, RICE sort, import, snapshot, undo)
subscribe(onChange: (r: Roadmap) => void): () => void   // returns an unsubscribe fn
verifyEditPassword(candidate: string): Promise<boolean> // gate for entering edit mode (see below)
```

### The two backends
- **[`src/store/localStore.ts`](src/store/localStore.ts)** — reads/writes one `localStorage` key
  (`sprintboard:v1`) holding the whole `Roadmap` JSON. `subscribe()` fires on writes in this tab.
- **[`src/store/supabaseStore.ts`](src/store/supabaseStore.ts)** — one shared board. The whole
  `Roadmap` is stored as a single JSONB row (`roadmaps.data`, `id = 'main'`). It keeps an in-memory
  `cache` that mutators update before upserting the full document. `subscribe()` opens a Postgres
  realtime channel on that row; remote edits replace `cache` and re-render. Writes also emit
  locally (optimistic) for instant feedback. Activated only when both `VITE_SUPABASE_*` env vars
  are present (`isSupabaseConfigured`).

### State flow (App.tsx)
`App` is the single source of UI truth. On mount it `loadRoadmap()`s and `subscribe()`s; the
subscriber `setFeatures(...)` is the **only** place `features` state is updated. Every mutation
calls a store function; the store notifies subscribers; the UI re-renders. This unidirectional flow
is identical in both backends — in shared mode the same path simply also receives teammates' edits.

### Undo
`App` keeps an in-memory `historyRef` stack (max 50). `snapshot()` pushes a deep copy of the
current `features` **before** add / delete / move / reorder / RICE-sort / import. Undo
(`Ctrl/Cmd+Z` or the button) pops and `replaceRoadmap`s the previous state. **RICE-value edits are
not snapshotted** (they'd flood history on each keystroke and are trivially re-edited).

## Domain logic

### Sprint generation — [`src/lib/sprints.ts`](src/lib/sprints.ts)
- Sprints are **derived from the calendar**, never persisted, so the grid can't drift.
- Anchored to the **first Monday of the year**, stepping every **14 days** to Dec 31.
- Each sprint **displays** as its two working weeks: Mon → the second Friday (`start + 11 days`).
  The underlying block is still 14 days, so columns are contiguous.
- `quarter` is derived from the **start date's month** (deterministic when a block straddles a
  quarter boundary — e.g. a sprint starting Jun 22 is Q2 even though it ends in July).
- `sprintIndexForDate()` (the "today" marker) uses the **full 14-day block** for containment, so it
  still resolves on the weekend gap between displayed Mon–Fri windows.
- For 2026 this places a sprint at **Mon Jul 6 – Fri Jul 17**.

### RICE ranking — in [`App.tsx`](src/App.tsx)
- Comparator `byRice`: **descending** `rice` (default 0), ties broken **alphabetically** by name
  (`title || jiraKey`, case-insensitive).
- The per-sprint **⇅ RICE** button (`sortSprintByRice`) reorders only that sprint's cards within the
  array, leaving other sprints untouched.
- RICE sort is the *default ranking applier*; manual drag-reorder is the override. New cards land at
  the bottom (rice 0).

### Drag & drop — [`App.tsx`](src/App.tsx) `onDragEnd` + droppable design
The reorder model avoids nested-droppable ambiguity by using **only leaf droppables**:
- **Every card is both draggable and droppable** ([`FeatureCard.tsx`](src/components/FeatureCard.tsx)
  merges a `useDraggable` and a `useDroppable` ref onto one node). Dropping a card **onto another
  card** inserts it **before** that card.
- **Each container has a "tail" droppable** filling the empty space below its cards
  (`SprintTail` in [`SprintColumn.tsx`](src/components/SprintColumn.tsx), `BacklogTail` in
  [`BacklogTray.tsx`](src/components/BacklogTray.tsx)). Its droppable id is the container id
  (`sprintId`, or `'backlog'`). Dropping on the tail **appends** to that container.
- There is **no container-level droppable** wrapping the cards — that's deliberate; it would
  out-overlap the cards under default `rectIntersection` collision and break precise insertion.

`onDragEnd` resolves the drop target (`over.id` is a feature id → insert before it; a container id →
append) and rebuilds the `features` array, then `replaceRoadmap`s it. A no-op drop (same place) is
ignored so it doesn't pollute undo history.

### Jira paste — [`src/lib/jira.ts`](src/lib/jira.ts)
`parseJiraEpic(plainText, html)` is called from the toolbar input's `onPaste`. It extracts:
- **URL**: a `…/browse/KEY` link in the plain text, else an `href` in the pasted HTML.
- **Key**: from the URL, else a `[A-Z][A-Z0-9]+-\d+` token in text/HTML.
- **Summary (name)**: first candidate with letters among — cleaned plain text, the anchor's inner
  text, `title=`/`aria-label=` attributes, then any stripped HTML text. Trailing ` - Jira` /
  `| Atlassian` suffixes and surrounding brackets are removed.

If a key is found, a feature is created (key + link if a URL was present). **If no summary is on the
clipboard, the card shows the key as its headline** (never "(no name)") — the name can be set with
the ✎ rename. A static app cannot call the Jira API, so the name only appears if it's on the
clipboard (Jira's "Copy link" gives only the URL; copying from the issue/board view includes the
title).

### Colour palette — [`src/lib/palette.ts`](src/lib/palette.ts)
A curated 12-colour palette where **every colour is dark enough for white text to meet WCAG AA
contrast** (≥ 4.5:1). `pickColor(usedColors)` returns the least-used colour (deterministic, no RNG)
so adjacent cards stay distinct.

### Sharing — [`src/lib/share.ts`](src/lib/share.ts)
- **Export/Import** the whole `Roadmap` as a JSON file.
- **Copy link** base64-encodes the roadmap into the URL hash (`#r=…`). On load, `App` decodes a hash
  if present, replaces the board, then clears the hash so later refreshes use stored data.

## UI & components

- **[`App.tsx`](src/App.tsx)** — owns `features`/`zoom`/`activeId`/`isNarrow`/`editable`/undo state;
  wraps the board in dnd-kit `DndContext` (single `PointerSensor`, 6px activation distance so
  clicks/taps aren't drags); wires every mutation to the store. Sets a `zoom-{year|quarter|month}`
  class on the root and a `--col-width` CSS variable per zoom. Holds the `editable` flag (default
  `false` = view mode) threaded to the whole tree, and `jumpToToday()` — a manual `animateScroll`
  (cubic ease-in, 1000 ms, both axes) on the `.board` viewport to the `#sprint-today` column.
- **[`Toolbar.tsx`](src/components/Toolbar.tsx)** — the **👁 View / ✎ Edit mode** toggle, add input
  (with Jira `onPaste`, hidden in view mode), Year/Quarter/Month zoom segments, Undo, Copy link /
  Export / Import, and the **Local / ● Live shared** mode badge. Import + Undo are disabled in view
  mode.
- **[`TimelineGrid.tsx`](src/components/TimelineGrid.tsx)** — the spanning Q1–Q4 band (horizontal
  layout only) + the track of sprint columns. Switches horizontal ↔ vertical via the `layout` prop;
  passes `editable` down.
- **[`SprintColumn.tsx`](src/components/SprintColumn.tsx)** — header (date emphasised, small Q,
  Today badge, **⇅ RICE** button — hidden in view mode), the cards, and the `SprintTail` droppable
  (disabled in view mode). The today column carries `id="sprint-today"` (the jump-scroll target).
- **[`FeatureCard.tsx`](src/components/FeatureCard.tsx)** — `CardBody` (presentational, also used in
  the `DragOverlay`) + the draggable/droppable wrapper. Renders the meta line `KEY • R.I.C.E.
  <input>`, the name (clamped to 2 lines in Year/Quarter, full in Month), the rename input, and the
  ✎ / × buttons. In view mode (`editable={false}`) drag/drop are disabled and the edit callbacks are
  withheld, so `CardBody` hides ✎/× and shows RICE as static text.
- **[`BacklogTray.tsx`](src/components/BacklogTray.tsx)** — the **Jump to current sprint** button +
  unscheduled features + `BacklogTail` (disabled in view mode).

Layout/zoom/accessibility notes:
- Zoom changes `--col-width` only (no re-layout). Year & Quarter clamp card names to 2 lines with an
  ellipsis (`.zoom-month .card__name` lifts the clamp).
- Narrow screens (`max-width: 720px`) flip the timeline to a vertical stack for usable touch-drag.
- The Today column gets a darker background (`.sprint--today`).

## Build (single-file output)

`npm run build` runs `tsc --noEmit` then `vite build`. `vite-plugin-singlefile` inlines all JS and
CSS into **one `dist/index.html`** (no `assets/` folder). Because the script is an inline module
with no external imports, the file even works opened directly via `file://`.

> **Important build-time gotcha:** Vite inlines `VITE_*` env vars **at build time**. So the Supabase
> URL/key are baked into the HTML when you build — changing them requires a **rebuild/redeploy**, not
> just a restart. (The anon key being in the bundle is expected and safe; see below.)

## Deploy to Vercel

The project is a git repo (`sprintboard/`, branch `main`). Vercel auto-detects the Vite preset
(build `npm run build`, output `dist`). `base: './'` in [`vite.config.ts`](vite.config.ts) keeps
asset paths relative.

- **CLI:** `vercel` (preview) / `vercel --prod` (production). `.vercel/` is gitignored.
- **Git:** push to GitHub and import the repo; pushes auto-deploy.

> **Preview vs production URLs / sign-in wall:** a URL with a random hash like
> `sprintboard-`**`6pnnq4g0x`**`-team.vercel.app` is a **preview** deployment. Vercel protects
> previews behind **Deployment Protection → Vercel Authentication** by default, which is why opening
> one shows a Vercel sign-in page. Share the **production** URL instead (`vercel --prod`, or the
> Domains section in the dashboard — no hash). If even production prompts a login, disable it under
> **Project → Settings → Deployment Protection**. With the open-link access model, protection should
> be **off**.

## Shared live board (Supabase)

SprintBoard chooses its backend automatically at startup:

| Mode | When | Behaviour |
|------|------|-----------|
| **Local** | no env vars | per-browser board (`localStorage`) — the default |
| **Live shared** | `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` set | one board everyone sees, realtime-synced |

The toolbar badge shows the active mode.

**One-time setup (~5 min):**
1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql) — it creates the `roadmaps`
   table, seeds the single `main` row, opens anon read/write via RLS policies, and adds the table to
   the `supabase_realtime` publication.
3. In **Project Settings → API**, copy the **Project URL** and the **anon public** key.
4. Set both env vars — locally in `.env.local` (template: [`.env.example`](.env.example)) and in
   **Vercel → Settings → Environment Variables**:
   ```
   VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR-PUBLIC-ANON-KEY
   ```
5. **Redeploy** (env vars bake in at build time). The badge should read `● Live shared`. Test by
   opening the URL in two browsers — an edit in one appears in the other within ~a second.

**Access model:** anyone with the link can view and edit the one shared board (no login). The anon
key is designed to be public; access is governed by the RLS policies in the schema. To restrict
editing later, add Supabase Auth and tighten the policies — only `store.ts`/`supabaseStore.ts`
change, not the rest of the app.

## Edit-mode password

Switching from read-only **View mode** into **Edit mode** prompts for a password
([`PasswordModal.tsx`](src/components/PasswordModal.tsx)). A correct password unlocks editing;
a wrong one keeps the board read-only. Leaving edit mode is instant (no prompt).

> **This is a friction gate, not hard security.** A static SPA with a public anon key cannot truly
> enforce write-locking — a determined user can flip client state in devtools or write with the anon
> key directly. The modal stops *casual/accidental* edits by stakeholders. Real edit-locking needs
> Supabase Auth + tightened RLS (see [Known limitations](#known-limitations--gotchas)).

Verification goes through the store seam like everything else —
`verifyEditPassword(candidate)` dispatches per backend:

- **Shared (Supabase) mode:** the password is stored **only as a bcrypt hash** in an `app_settings`
  table that the anon role cannot read. A `SECURITY DEFINER` Postgres function
  (`verify_edit_password`) does the comparison server-side and returns just a boolean — the hash
  never reaches the client. **Set or change the password** by editing the `crypt('CHANGE-ME', …)`
  string in [`supabase/schema.sql`](supabase/schema.sql) (section 5) and running that one statement
  in the SQL Editor — no redeploy needed.
- **Local mode:** there's no server, so it compares against the build-time `VITE_EDIT_PASSWORD`
  env var (defaults to `edit` if unset) — enough to exercise the modal offline.

## Project layout

```
sprintboard/
  index.html               Vite entry (near-empty shell; React fills #root)
  vite.config.ts           react + singlefile plugins, base: './'
  .env.example             template for the Supabase env vars
  .env.local               your local keys (gitignored; created from the template)
  supabase/
    schema.sql             run once in Supabase to create the shared board + RLS + realtime
  scripts/
    open-dist.mjs          cross-platform "open dist/index.html" for build:open
  src/
    main.tsx               React bootstrap
    App.tsx                state, DnD context, undo, all mutation wiring
    index.css              all styling (no framework)
    vite-env.d.ts          types for import.meta.env.VITE_*
    lib/
      sprints.ts           calendar → Monday-aligned 2-week sprints + quarter
      palette.ts           WCAG-AA white-text colour palette + pickColor
      jira.ts              parse a pasted Jira epic → {key, url, summary}
      share.ts             JSON export/import + URL-hash snapshot
    store/
      types.ts             Feature / Sprint / Roadmap
      store.ts             dispatcher: picks backend, re-exports the surface, exports isShared
      localStore.ts        localStorage backend
      supabaseStore.ts     shared Supabase backend + realtime
    components/
      Toolbar.tsx          add / paste / zoom / undo / share / mode badge
      PasswordModal.tsx    password prompt shown when entering edit mode
      TimelineGrid.tsx     quarter band + sprint track, horizontal/vertical
      SprintColumn.tsx     sprint header (+ ⇅ RICE) + cards + tail droppable
      FeatureCard.tsx      card body, RICE input, rename, drag+drop, Jira link
      BacklogTray.tsx      unscheduled features + tail droppable
```

## Known limitations & gotchas

- **Concurrency (shared mode)** is whole-document **last-write-wins**. Realtime keeps clients in
  sync, so simultaneous-edit clobbering is rare for a small group, but two people editing the exact
  same instant can overwrite each other. Field-level merging would require a row-per-feature schema.
- **Env vars are build-time.** Changing Supabase keys needs a rebuild/redeploy. The anon key is
  inlined into the single-file bundle — that's expected and safe (RLS governs access).
- **No auth.** The shared board is open to anyone with the link by design. Add Supabase Auth +
  stricter RLS to lock it down.
- **Jira names** only appear if the clipboard contains them (see [Jira paste](#domain-logic)).
- **Ordering = array order.** Don't introduce an `order` field without removing the array-order
  reliance, or the two will fight. RICE sort and manual reorder both rewrite the array.
- **Sprints are derived**, tied to `new Date().getFullYear()`. There is currently no multi-year or
  configurable-start support; the grid is the current calendar year.
- The dev server runs on a fixed port (`5174`).
