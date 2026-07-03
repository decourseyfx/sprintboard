# SprintBoard — Project Status & Plan

_Last updated: 2026-07-02_

A single source of truth for **what we set out to build, what's done, and what's left**. For deep
implementation detail (data model, module responsibilities, drag/drop internals), see
[`README.md`](README.md) — this document is the plan + progress + roadmap narrative.

---

## 1. Problem & goal

A dead-simple **feature/roadmap planner for company stakeholders**, hosted online so multiple people
can open a link. The defining design idea: **the 2-week sprint grid is fixed rails, and planning is
just dropping coloured cards onto them** — so the whole year is readable at a glance, even from
across the room. Simplicity and immediate understandability over feature depth.

**Status: shipped and live.** Deployed on Vercel with a shared live board backed by Supabase.

---

## 2. Original requirements → status

All of the initial brief is implemented:

| Requirement | Status |
|-------------|--------|
| Hosted online, accessible via a link by multiple people | ✅ Vercel + shared Supabase board |
| Simple, intuitive, immediately understandable UI | ✅ |
| Drag & drop features into predefined calendar "slots" (gantt-like) | ✅ |
| Mobile friendly / fully responsive | ✅ horizontal desktop ↔ vertical touch layout |
| Predefined 2-week sprints to end of the calendar year | ✅ derived from the calendar |
| Quarterly prefix (e.g. Jul–Sep ⇒ Q3) | ✅ spanning Q1–Q4 band + per-sprint quarter |
| Sprint blocks uniform; features snap into a 2-week window | ✅ cards live inside a sprint column |
| Each feature a distinct colour, legible from a distance | ✅ WCAG-AA palette |
| Add / delete features; drag & snap to specific sprints | ✅ |
| Zoom to month / quarter / annual view | ✅ Year / Quarter / Month |

---

## 3. Architecture (the plan we committed to)

- **Static Vite + React + TypeScript SPA.** No router, no CSS framework, no state library. UI state
  lives in `App.tsx`; styling is one plain stylesheet.
- **@dnd-kit** for drag & drop (Pointer/Touch sensors → one code path for mouse and touch; native
  HTML5 DnD doesn't work on touch).
- **The persistence seam (the core architectural bet):** every read/write goes through one module,
  [`src/store/store.ts`](src/store/store.ts), which dispatches to interchangeable backends with an
  identical async surface. Nothing else in the app touches storage.
  - [`localStore.ts`](src/store/localStore.ts) — per-browser `localStorage` (default / offline).
  - [`supabaseStore.ts`](src/store/supabaseStore.ts) — one shared live board (Postgres + realtime).
  - The backend is chosen at startup by presence of the `VITE_SUPABASE_*` env vars. A toolbar badge
    shows **Local** vs **● Live shared**.
- **Shared board data model:** the entire `Roadmap` is one JSONB document (row `id = 'main'`).
  Mirrors the localStorage model, so ordering / RICE / Jira fields round-trip for free.
  Whole-document **last-write-wins**; realtime keeps clients in sync.
- **Key invariant:** the order of the `features` array **is** the vertical display order within each
  sprint. Reordering and RICE-sort both rewrite the array; there is no separate `order` field.
- **Single-file build:** `vite-plugin-singlefile` inlines everything into one `dist/index.html`
  (works even via `file://`).

**Access model chosen:** anyone with the link can view **and** edit the one shared board (no login).
The Supabase anon key is public by design; access is governed by row-level-security policies.

---

## 4. Feature progress (all ✅ done)

- ✅ Fixed 2-week sprint grid, **Monday-aligned**, shown as two working weeks (e.g. `Jul 6 – 17`).
- ✅ Spanning **Q1–Q4 band**; quarter derived from each sprint's start date.
- ✅ **Snap-to-sprint** (cards live inside columns; no half-overlap).
- ✅ **Zoom** Year / Quarter / Month (column density via CSS var; no re-layout).
- ✅ **Responsive**: vertical stack + touch-drag on narrow screens.
- ✅ **Add / delete / drag / reschedule**; Backlog tray for unscheduled features.
- ✅ **Distinct, accessible colours** (palette tuned so white card text meets WCAG AA).
- ✅ **Jira epic paste** → feature with key + new-tab link; robust parser (URL / smart-link HTML /
  `title` attr / suffix stripping); falls back to key-as-name; **inline rename** (✎ or double-click)
  as the escape hatch.
- ✅ **RICE prioritisation**: editable score per card; per-sprint **⇅ RICE** sort (desc, ties
  alphabetical, un-scored = 0 = bottom).
- ✅ **Manual vertical reorder** within a sprint (drop-on-card = insert before; drop-on-tail =
  append).
- ✅ **Today column** shaded darker + red accent + badge.
- ✅ **Jump to current sprint** — backlog-bar button that smooth-scrolls the board to the today
  column (cubic ease-in, 1000 ms; horizontal on desktop, vertical on mobile; honours
  `prefers-reduced-motion`; disabled when the year has no current sprint).
- ✅ **Edit / View mode toggle** — toolbar toggle (any viewer, no roles) between the editable board
  and a read-only view mode that hides per-card ✎/×, renders RICE as static text, disables drag +
  drop targets, hides the add input and per-sprint ⇅ RICE sort, and disables Import + Undo. **View
  mode is the default on load**; editing is opt-in.
- ✅ **Password-gated editing** — entering edit mode prompts for a password (leaving is instant).
  Verified through the store seam (`verifyEditPassword`): shared mode checks a bcrypt hash
  server-side via a `SECURITY DEFINER` RPC (hash never leaves Postgres; anon can't read the
  `app_settings` table); local mode compares a `VITE_EDIT_PASSWORD` env var. A **friction gate**,
  not enforcement — a static SPA can't hard-lock writes without Auth + RLS (see §7).
- ✅ **Undo** (Ctrl/Cmd+Z or button; ~50-step history; snapshots before add/delete/move/reorder/
  sort/import).
- ✅ **Sharing**: JSON export/import + URL-hash snapshot link.
- ✅ **Shared live backend** (Supabase) with **localStorage fallback**; realtime cross-device sync.
- ✅ Deployed to **Vercel** (CLI) at a public production URL.

---

## 5. Deployment status

- **Hosting:** Vercel, deployed via the **Vercel CLI** (`vercel --prod`). No git remote is
  configured; the CLI uploads the working directory directly.
- **Backend:** Supabase project live; `roadmaps` table + `main` row + RLS policies (anon
  select/insert/update) + realtime publication all in place (see
  [`supabase/schema.sql`](supabase/schema.sql)).
- **Env vars** (set in Vercel **and** local `.env.local`, baked in at build time):
  `VITE_SUPABASE_URL` (bare project URL — **no `/rest/v1`, no trailing slash**) and
  `VITE_SUPABASE_ANON_KEY`.
- **Verified working:** cross-device sync + reload persistence confirmed.

### Resolved deployment issues (for future reference)
1. **Vercel sign-in wall** — was opening a *preview* URL (random hash), which Vercel protects by
   default. Fix: use the *production* URL / disable Deployment Protection.
2. **Cards not saving** — `VITE_SUPABASE_URL` was set to a REST endpoint (`…supabase.co/rest/v1/`)
   instead of the bare project URL, so every call hit an invalid doubled path and realtime failed.
   Fix: correct the env var. **Hardened in code** — `supabaseStore.ts` now strips a stray `/rest/v1`
   or trailing slash so this can't recur (commit `b671098`).

---

## 6. Git status

Local `main` branch, **not pushed to any remote** (no remote configured; `gh` not installed).
Deployment is via Vercel CLI, so a remote isn't required — the commits are local history/backup.

```
05f20ac  Default to read-only view mode on load
79abdf5  Add edit / view mode toggle (read-only view mode)
9eb3617  Add "Jump to current sprint" button to the backlog bar
7787124  Add PROJECT_STATUS.md — plan, progress, and remaining tasks
b671098  Normalize VITE_SUPABASE_URL (tolerate /rest/v1 or trailing slash)
e412369  Rewrite README as a full implementation reference
a3889df  Add shared live board via Supabase (with localStorage fallback)
bff95b6  Initial commit: SprintBoard roadmap planner
```

`.env.local` (real keys) is gitignored and never committed.

---

## 7. Remaining / optional tasks

Nothing is required — the app is complete and live. These are opportunities, roughly prioritised:

### Small / near-term
- [ ] **⚠ Activate the edit-password gate on the live board.** The password code shipped, but the
      shared board needs the new schema run once: open [`supabase/schema.sql`](supabase/schema.sql)
      **section 5**, change `crypt('CHANGE-ME', …)` to your real password, and run it in the Supabase
      SQL Editor. Until then, `verify_edit_password` doesn't exist, the RPC errors, and the gate
      **fails closed — nobody can enter edit mode on the live board.** (No redeploy needed; it's a DB
      function, not a build-time value.) Local mode already works via `VITE_EDIT_PASSWORD` (default
      `edit`).
- [ ] **Redeploy** to ship the URL-normalization safety net (`b671098`). Optional — the env var is
      already correct, so nothing is broken without it.
- [ ] **Visible "⚠ couldn't save" banner.** Save failures currently only log to the console (which
      hid the `/rest/v1` bug). Surfacing them would make any future backend hiccup obvious. _Offered;
      not yet built._
- [ ] **Push to GitHub** (offsite backup + enables auto-deploy-on-push). Needs a remote created
      first (`gh` or the browser). Currently local-only by choice.

### Larger / future direction
- [ ] **Authentication & edit permissions** — e.g. Supabase Auth: view-open + sign-in-to-edit, or
      fully private. Would tighten the RLS policies; only `store.ts` / `supabaseStore.ts` change.
- [ ] **Field-level concurrency** — current model is whole-document last-write-wins. A row-per-feature
      schema would allow finer merging if simultaneous editing becomes common.
- [ ] **Multiple boards / teams** — currently a single shared board (`id = 'main'`). Could key boards
      by an id in the URL.
- [ ] **Presence / live cursors** — show who else is viewing/editing (Supabase realtime presence).
- [ ] **Multi-year & configurable start** — sprints are derived for `new Date().getFullYear()` only;
      no cross-year or custom-anchor support yet.

---

## 8. Known limitations

- **Concurrency:** whole-document last-write-wins (fine for a small stakeholder group; realtime makes
  clobbering rare).
- **Env vars are build-time:** changing Supabase keys requires a rebuild/redeploy, not just a
  restart. The anon key is inlined into the bundle — expected and safe (RLS governs access).
- **No auth:** the shared board is open to anyone with the link, by design.
- **Jira names** only appear if present on the clipboard (Jira "Copy link" gives only the URL; copy
  from the issue/board view for the title). Rename covers the gap.
- **Sprints are single-year, derived** — no multi-year or configurable start.

---

## 9. How to run / build / deploy (quick reference)

```bash
cd sprintboard
npm install
npm run dev          # local dev at http://localhost:5174
npm run build        # type-check + single-file dist/index.html
vercel --prod        # deploy to production (your Vercel auth)
```

Local mode by default; set `VITE_SUPABASE_*` (see [`.env.example`](.env.example)) for the shared
board. Full details in [`README.md`](README.md).
