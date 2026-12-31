# WireBoard Pro — Engineering & Product Audit Report

**Repository:** `/Users/vinaykongari/personal/wireboard-pro`  
**Audit Date:** 2026-12-31  
**Scope:** Read-only code, build, algorithmic benchmark, and workflow audit (no source, configuration, or dependency files modified).

---

## Implementation status

The audit findings and benchmark numbers below describe the original checkout. This table tracks implementation across P0, P1, and P2.

| Finding | Status | Implemented or still open |
|---|---|---|
| F-01 · Build and editor regressions | ✅ Fixed | Corrected the Auto Layout insertion indicator and drop arguments, restored flow-child controls, aligned the flex-grow and slider types, added accessible Gap/Padding controls with end-of-adjustment undo commits, and fixed Command Palette widget insertion. Added a CI workflow for type-check, build, and browser tests. |
| F-02 · Save reliability, history, and serialization | ✅ Fixed | IndexedDB stores page elements separately from the board manifest and viewport data. Document writes commit together and reuse unchanged page records. Startup migrates legacy saves once and leaves the original copy intact. The shared 60-entry per-page undo history stays in memory. Failed writes can be retried, and a bounded tab-local checkpoint can recover small pending edits after reload. |
| F-03 · SVG fidelity and wireframe ungrouping | ✅ Fixed | SVG exports visible active-page content via the shared drawing routines. Ungroup uses the same widget drawing routines to create editable vector shapes and text, retaining the original layout footprint and connector anchor through an invisible frame. Parts survive save, reload, and SVG export. Fonts use family references and fallbacks, and SVG shadow filters approximate Canvas shadows. Decomposed parts retain the appearance of the theme and sketch settings at the time of ungrouping. |
| F-04 · Delete, duplicate, and connector integrity | ✅ Fixed | Keyboard, toolbar, Layers, and eraser deletion use a shared lock-aware operation. Drag-to-erase previews the sweep and commits one undoable deletion. Deletion detaches children and clears missing connector bindings. Duplication offsets both endpoints, remaps copied frame/group/connector relationships, and detaches links to items outside the copied selection. |
| F-05 · Large-board interaction costs | 🟡 Profiled bottlenecks fixed | Indexed Auto Layout child and descendant lookups, coalesced drag and resize previews, cached stable geometry and alignment targets, removed idle canvas callbacks, and moved live freehand ink onto a separate canvas. Move and resize drafts share untouched objects. Connector snapping uses a spatial index and runs once per frame. Viewport culling still scans the board. |
| F-06 · State ownership, subscriptions, and image cache | ✅ Fixed | CanvasStage owns rendering, gesture drafts, text editing, viewport input, and the bounded image cache. Editor panels call the stage through a small imperative API. Drawing options belong to each canvas, SVG, or ungrouping context. Camera movement updates the canvas directly. The inspector subscribes to selected elements and their Auto Layout parent. Layers uses a virtualized, memoized list. The app shell no longer subscribes to page contents or selection. |
| F-07 · Gesture cancellation, inline Escape, and Fit Content | ✅ Fixed | Pointer cancellation, lost capture, and Escape discard drafts. Pinching cancels an in-flight draw. Inline text can be canceled with Escape, and Fit Content excludes hidden elements. |
| F-08 · Documented features and backup restore | ✅ Fixed | Full-board JSON backup and restore supports legacy downloads. Current-page 2× PNG export, an interactive corner minimap, and separate Line and Freehand Pen Arrow tools are available. The README and starter templates describe the shipped controls. |
| F-09 · Accessibility and focus | ✅ Implemented | The named canvas region provides keyboard pan, nudge, and separate zoom controls. Layers provides keyboard browsing, selection, editing, and named row actions. The command palette supports arrow navigation and Enter. Inline editing is anchored to the element and returns focus on keyboard completion or cancellation. Browser magnification remains available, and the Layers panel and zoom controls fit a 320 px viewport. Chrome verified keyboard behavior and accessible names. A dedicated screen-reader session and physical touch-device testing have not been run. |
| F-10 · Startup bundle and fonts | 🟡 Reduced; size target open | Removed the duplicate font stylesheet and the unused Lucide package. Deferred the wireframe catalog, mid-fi renderer, export and ungroup code, and minimap. The startup JavaScript dropped to 618.84 kB (188.08 kB gzip). Vite’s 500 kB warning still applies. |
| F-11 · Saved-board hydration | ✅ Fixed | Validates pages, elements, camera, and relationships. Loads valid content from mixed payloads, normalizes legacy data, and surfaces recovery warnings. Startup leaves existing storage intact until a save is triggered by an edit or preference change. |

### P0 verification

- [x] `npm run lint` passed.
- [x] `npm run build` passed.
- [x] All 7 Chrome regression tests passed against the production build. Coverage includes Auto Layout drop, slider undo, palette insertion, gesture cancellation, pinch transition, locked deletion, connector duplication, reload flush, save retry, and recovery of malformed saved data.
- [x] CI workflow added. Local checks verify the commands, and the first hosted CI run is pending.

### P1 verification

- [x] Preserve independent undo and redo when switching, adding, and deleting pages.
- [x] Download and restore a full multi-page JSON board with confirmation. Reject malformed and unsupported files, and accept the original single-page format.
- [x] Export visible canvas content to vector SVG using the shared drawing routines.
- [x] `npm run lint` and `npm run build` passed.
- [x] All 12 Chrome regression tests passed against the production build. The new tests cover independent page history, a multi-page backup round trip, invalid and legacy file handling, SVG geometry and hidden bounds, rasterization of an embedded image, and export of all 75 wireframe widgets.

### P1 accessibility and ungrouping verification

- [x] Keyboard-operable canvas, Layers, and command palette with named controls, focus restoration, and separate canvas zoom.
- [x] Editable vector shapes and labels after ungrouping, with connector bindings and undo preserved.
- [x] `npm run lint` and `npm run build` passed.
- [x] All 17 Chrome tests passed against the production build. New coverage includes keyboard editing and focus restoration, command navigation, 320 px layout, device decomposition and connector binding, and undo of a mid-fidelity widget decomposition.

---

### P1 large-board performance verification

The production build was profiled in headless Chrome 159 on an Apple M3 at 1100 × 760 CSS pixels and DPR 2. [The profiling harness](scripts/profile-board.mjs) seeds a fresh page for each case and checks that the measured drag or resize commits. The mixed fixtures contain 100, 1,000, or 5,000 boxes and freehand strokes. The nested fixtures contain 1,500 or 5,000 elements, including fixed Auto Layout frames, nested frames, and bound connectors. Each interaction samples 45 frame intervals. Drag and resize send three pointer moves per interval. Run `npm run build` and then `node scripts/profile-board.mjs` to repeat it. Set `WIREBOARD_CHROME_CHANNEL=chrome` to use an installed Chrome.

| Scenario | Frame interval p50/p95 (ms) | Input dispatch p50/p95 (ms) | Paint callback p50/p95 (ms) |
|---|---:|---:|---:|
| Nested resize, 1,500 | 16.7/33.3 → 16.7/16.8 | 20.8/24.6 → 0.1/0.4 | 0.1/0.2 → 1/2 |
| Nested resize, 5,000 | 183.4/266.6 → 16.7/16.7 | 188.6/265.6 → 0/0.1 | 0.2/0.3 → 1.7/2.8 |
| Dense pan, 5,000 | 16.7/16.7 → 16.7/16.7 | 0.1/0.2 → 0/0.2 | 3.8/5.5 → 3.3/4.5 |
| Dense zoom, 5,000 | 16.7/16.7 → 16.7/16.7 | 0.1/0.2 → 0.1/0.2 | 3.7/7.1 → 3.6/4.9 |
| Dense drag, 5,000 | 16.7/16.8 → 16.7/16.8 | 1.5/4.9 → 0.1/0.2 | 3.7/5.3 → 3.4/5.3 |
| Mostly offscreen drag, 5,000 | 16.7/16.7 → 16.7/16.7 | 2.6/4 → 0.2/0.4 | 0.5/0.8 → 1.6/2.7 |

An idle 5,000-element board went from **61 to 0 canvas animation callbacks** in one second, with zero paints in both builds. The optimized paint callback includes queued drag and resize work. The two CPU columns are measured separately and their percentiles should not be added. Frame interval reflects the browser probe cadence. Rasterization, pointer-down latency, and physical devices were not measured separately.

- [x] Index frame membership once per Auto Layout pass and traverse descendants directly. Reuse the element lookup for connector synchronization.
- [x] Process the latest drag and resize sample once per paint. Flush the pending sample on release and discard it on cancel.
- [x] Schedule canvas frames on demand. Keep repainting while the laser trail fades, then stop.
- [x] Reuse stable element bounds and freehand paths, and reuse alignment targets during a drag.
- [x] `npm run lint` and `npm run build` passed.
- [x] All 21 tests passed in the Playwright suite against the production build. Added regression coverage for nested layout and connector geometry, alignment tie order, immediate release after a queued resize, and idle scheduling after the laser fades.

---

### P1 storage, subscriptions, and image-cache verification

- [x] Keep camera and page-navigation writes separate from the board payload. Legacy documents load with or without view data, and old view data cannot override a newer board revision.
- [x] Serialize elements only for changed pages during document saves. A two-page fixture verified one changed-page encoding and no unchanged-page re-encoding.
- [x] Store undo and redo as shared element snapshots. Tests check that cloned but unchanged elements and freehand points retain their original references, including after reordering.
- [x] Remove the whole-store editor subscription. Isolate camera painting, zoom display, and undo/redo availability.
- [x] Bound strong image retention by count and estimated decoded bytes. Allow weak reuse for overflow images, prune unused active-page sources, and clear the cache on unmount.
- [x] `npm run lint` and `npm run build` passed. All 28 Playwright cases passed, including camera-only navigation without a board rewrite, image redraw after page switching, and storage failure recovery.

---

### P1 IndexedDB and canvas separation verification

- [x] Migrate legacy localStorage boards into IndexedDB before mounting the editor. Keep the original localStorage data available as a recovery copy.
- [x] Persist document metadata and changed page records in one transaction. Save camera and page navigation separately. Verify a board larger than 6 MiB can be restored and reloaded.
- [x] Keep failed writes retryable. Replay a small tab-local checkpoint if the final IndexedDB transaction cannot finish before reload.
- [x] Separate canvas gestures, rendering, image caching, and inline editing into CanvasStage. Keep the editor’s controls and panels in App.
- [x] Remove shared mutable renderer flags. Canvas, SVG export, and ungrouping each use their own drawing options.
- [x] `npm run lint`, `npm run build`, and the seven browser-independent tests passed.
- [x] All 30 Playwright tests passed against the current production build, including legacy migration, page-level writes, reload of a 6 MiB board, interrupted-save recovery, and independent renderer options. The resize profiler also completed both IndexedDB-backed smoke fixtures at 1,500 and 5,000 elements.

IndexedDB still uses the browser’s origin quota. The tab-local checkpoint is capped at 750,000 serialized characters for small outstanding writes and applies within the same tab. Larger pending writes rely on the IndexedDB transaction completing.

---

### P2 startup and documented workflow verification

- [x] Load one Google Fonts stylesheet and repaint the canvas when fonts finish loading.
- [x] Defer the full wireframe catalog and thumbnails while keeping names available to Layers and the command palette. Load mid-fi drawing routines when a mid-fi element becomes visible. Load SVG, PNG, ungrouping, and the minimap on demand. Remove the unused Lucide package and its lockfile entries.
- [x] Download visible content from the active page as a 2× PNG with the page background. Limit exports to 8,192 pixels per edge and 16,777,216 pixels total. Keep the export dialog open with an SVG option when a page is too large.
- [x] Provide an opt-in minimap under board utilities. Click to recenter, or use the arrow keys and Enter when the map has focus. The toggle applies to the current session.
- [x] Expose Line (L) and Freehand Pen Arrow (Shift+P) in the toolbar. Keep K for the laser pointer. Update the README and the starter templates.
- [x] Pass `npm run lint`, `npm run build`, and all 35 Playwright tests against the production build. Five new cases cover deferred requests and the single font stylesheet, PNG dimensions and pixels, oversized PNG errors, minimap keyboard navigation, and both drawing tools.
- [ ] Reach the original 500 kB entry chunk target. The P2 baseline was 671.49 kB (201.94 kB gzip). The production build now emits 618.84 kB (188.08 kB gzip), a reduction of 52.65 kB before gzip and 13.86 kB after gzip.

The optional offline pnpm lockfile validation could not complete because the local package mirror lacked Tabler metadata required for its supply-chain checks.

---

### Pen, live ink, and editor rendering verification

- [x] Give pen input priority during a gesture. Ignore touch contacts during pen use, let a pen take over a touch draft, and reserve pinch for two touch contacts.
- [x] Add an opt-in **Pen-only drawing** toggle in board utilities. A finger pans and two fingers pinch while the pen uses the selected tool. The toggle applies to the current session.
- [x] Render live Pen, Freehand Pen Arrow, and Highlighter strokes on a transparent canvas. Preserve coalesced samples when available, filter samples in screen space, and commit one stroke on release with its final sample. Cancellation clears the preview.
- [x] Scope the inspector to selected elements, their relevant Auto Layout parent, and tool defaults. Keep the app shell independent of board content, and subscribe to page details only while the page menu is open.
- [x] Virtualize Layers and memoize its rows. Keep the active row mounted for focus restoration and preserve keyboard traversal, selection, and row actions.
- [x] Pass `npm run lint`, `npm run build`, and all 39 Playwright tests. New coverage includes pen and touch arbitration in both orders, coalesced input and overlay cleanup, the Pen-only navigation toggle, and focus across virtualized Layers.

[The ink profiler](scripts/profile-ink.mjs) used the saved pre-change production build and the final production build in headless Chrome 159 on Apple M3 at 1,100 × 760 CSS pixels and DPR 2. Each fixture started with 5,000 visible elements, including 1,000 committed freehand strokes. Each condition sampled five 12-move strokes using the Pen tool and verified all five strokes saved. Run `WIREBOARD_CHROME_CHANNEL=chrome node scripts/profile-ink.mjs` after building. Pass a saved build directory as the first argument to profile that build.

| Metric | Layers closed, before → after | Layers open, before → after |
|---|---:|---:|
| Main canvas paints during each stroke | 12 → 0 | 12 → 0 |
| Live ink canvas paints during each stroke | 0 → 12 | 0 → 12 |
| Mounted layer rows at start | 0 → 0 | 5,000 → 22 |
| React root commits from stroke release to the second animation frame | 2 → 1 | 2 → 1 |
| Median stroke release to second animation frame | 32 → 28 ms | 108 → 29 ms |

The idle and nested resize smoke profiles also passed. The idle board scheduled zero canvas callbacks, and both nested resize fixtures recorded a 16.7 ms p95 frame interval.

The timing is a scripted mouse-input comparison, and the mixed pen and touch tests use simulated events. Physical pen latency and palm rejection still need device testing. Real stylus pressure and tilt are outside this change.

---

### Pointer-down, connector snapping, and drag-to-erase verification

- [x] Defer move and resize drafts until movement starts. Clone moving elements and their connector dependents, or the objects Auto Layout may modify during resize. A click without movement creates no geometry draft. Undo retains the original point data.
- [x] Index eligible connector anchors by world position, coalesce connector moves into one lookup per frame, and flush the last position on release. A bounds-filtered scan handles the initial press when the index is cold. Anchor snapping retains its zoom-adjusted radius and topmost tie order.
- [x] Preview erasing as the pointer crosses objects, including crossings between sparse samples and the final release sample. Commit the entire sweep in one undo step. Locked and hidden elements remain protected. Canceling restores the previewed objects and creates no undo entry.
- [x] Verify that loaded connector-to-connector bindings follow a moved target and that erasing a target clears its connector bindings. Verify endpoint resizing, cancellation, and undo.
- [x] Pass the TypeScript check, production build, and all 43 Playwright tests.
- [x] Rerun the nested Auto Layout resize smoke profile. Both fixtures held a 16.7 ms p95 frame interval. Paint callback p95 was 2.0 ms at 1,500 elements and 4.2 ms at 5,000 elements.

[The gesture profiler](scripts/profile-gestures.mjs) compared the saved pre-change production build and the final build in headless Chrome 159 on an Apple M3 at 1,100 × 760 CSS pixels and DPR 2. The selection fixture has 5,000 offscreen objects, including 1,000 strokes of 120 points each, and one visible drag target. The connector and eraser fixtures use 5,000 offscreen boxes with visible test targets. The harness checks saved coordinates, connector bindings, and erase counts. Run `WIREBOARD_CHROME_CHANNEL=chrome WIREBOARD_EXPECT_SWEEP=1 node scripts/profile-gestures.mjs` after building. The optional path argument accepts a previous build directory. Omit `WIREBOARD_EXPECT_SWEEP` to profile the old click-only eraser.

| Measurement | Before | After |
|---|---:|---:|
| Selection pointer-down dispatch, p50 / p95 | 1.6 / 5.9 ms | 0.1 / 3.8 ms |
| Selection drag paint callback, p95 | 2.5 ms | 2.1 ms |
| Connector pointer-down dispatch, one press | 2.1 ms | 0.9 ms |
| Connector move dispatch, p95 across 96 events | 1.1 ms | 0.1 ms |
| Connector paint callback, p95 | 0.4 ms | 1.1 ms |
| Connector release dispatch, one release | 3.3 ms | 6.2 ms |
| Eraser pointer-down / release dispatch, one sweep | 2.5 / 8.1 ms | 0.6 / 4.2 ms |
| Elements erased by the same sparse sweep | 1 of 9 | 9 of 9 |

Connector lookup now runs in the frame callback. The measured connector paint and release times rose even as move dispatch fell. These timings measure browser-side work from scripted input. The eraser also passed a simulated pen test. Physical device timing and eraser feel still need stylus testing.

---

## 1. Executive Summary

WireBoard Pro has a responsive Canvas 2D rendering core, rich wireframe catalog (75 widgets in `WIREFRAMES`), and well-structured TypeScript domain modules (`geometry.ts`, `autoLayout.ts`, `renderer.ts`). However, the current checkout has **broken TypeScript compilation (`tsc` fails with 11 errors in `src/App.tsx`)**, which masks **four live runtime failures** in Auto Layout and the Command Palette, alongside material gaps in persistence safety, export fidelity, and canvas accessibility.

### Highest-Value Findings
1. **Broken TypeScript build & 4 live runtime regressions (`F-01`)**: `npm run lint` (`tsc --noEmit`) and `npm run build` (`tsc -b && vite build`) fail with 11 errors in `src/App.tsx`. The type mismatches correspond directly to runtime bugs: Auto Layout drop-bar rendering reads undefined `barX1..barY2` properties, dropping an element into an Auto Layout frame throws `TypeError: draggedIds.has is not a function`, Auto Layout child controls (`flexGrow`, `alignSelf`, reorder) are hidden because `App.tsx` checks `'auto'` instead of `'flow'`, and Command Palette wireframe insertion passes a `WireframeDef` object instead of an `id` string.
2. **Whole-board JSON history & silent storage data loss (`F-02`)**: Every committed edit stores a full `JSON.stringify(elements)` snapshot (up to 60 steps: ~93.2 MB estimated at 5,000 elements) and writes all pages into a single `localStorage` key (`wireboard-pro-v1`) on a 350 ms debounce, swallowing `QuotaExceededError` silently and resetting per-page undo history on `switchPage`.
3. **Low-fidelity SVG export & partial wireframe ungrouping (`F-03`)**: `exportElementsToSvg` renders text, images, frames, and all 75 `wf-*` widgets as plain `<rect>` placeholders without `<text>`, `<image>`, arrowheads, or curved/elbow paths, and does not skip `hidden` elements.
4. **Inconsistent Delete / Duplicate & dangling connector bindings (`F-04`)**: Toolbar Delete and Layers Delete bypass `locked` checks, orphan Auto Layout children, and skip `syncBoundConnectors`; Duplicate fails to offset `x2`/`y2` on connectors and retains stale `startBind`/`endBind`/`parentFrameId` references.
5. **Documented features absent from UI (`F-08`)**: `README.md` advertises 2x HiDPI PNG export, JSON restore, a corner Minimap, and a `pen-arrow` tool (`templates.ts` even hints `(K)`), none of which are wired into the UI (`showMinimap`/`toggleMinimap` and `MapIcon` are dead code).

### What to Tackle First
1. Fix all 11 TypeScript errors in `src/App.tsx` (`F-01`) and enforce `tsc -b` in CI so `npm run build` passes cleanly.
2. Unify element deletion and duplication helpers (`F-04`) so Keyboard Delete, Toolbar Delete, Layers Delete, and Duplicate preserve locking, Auto Layout hierarchies, and connector bindings.
3. Add a visible storage-quota warning, `pagehide` flush, JSON import/restore, and per-page undo preservation (`F-02`, `F-08`).

---

## 2. Current Architecture

### Data-Flow & Ownership Map

```
User Input (Pointer / Wheel / Keyboard / Paste / Drop)
  │
  ├──▶ Transient Gesture Refs (src/App.tsx)
  │      camRef, elsRef, selRef, interactRef, pinchRef,
  │      marqueeRef, guidesRef, snapAnchorRef, dropTargetRef, laserTrailRef
  │        │
  │        ├── setFastRender(true) ──▶ dirtyRef.current = true
  │        │
  │        └── rAF Loop (App.tsx:359-629)
  │              ├── Adaptive Grid + Viewport Culling (getBounds)
  │              ├── drawElement() (src/utils/renderer.ts)
  │              └── Selection Handles, Smart Guides, Snap Rings, Drop Bar
  │
  └──▶ Commit on PointerUp / Wheel Debounce / Action (src/store/useBoardStore.ts)
         ├── applyAutoLayout() + syncBoundConnectors()
         ├── setElements(..., push=true) ──▶ 60-step JSON history[]
         └── scheduleSave() (350ms) ──▶ localStorage['wireboard-pro-v1']
```

| Concern | Primary Owner | Secondary / Mirrored Copy | Notes |
|---|---|---|---|
| **Document elements & pages** | `useBoardStore` (`src/store/useBoardStore.ts:103-147`) | `elsRef.current` (`src/App.tsx:70`) | Mutated in-place during drag/resize/Auto Layout, then committed back via `setElements`. |
| **Viewport camera** | `useBoardStore.camera` & `pages[].camera` | `camRef.current` + `zoomLabelRef` (`src/App.tsx:66-69`) | Wheel/pinch updates `camRef` and DOM text directly; syncs to store on `pointerup` / 120 ms wheel timeout. |
| **Selection** | `useBoardStore.selectedIds` | `selRef.current` (`src/App.tsx:71`) | Inline text edit state (`editingId`, `editText`) lives in local React state (`App.tsx:84-85`) + `editingRef`. |
| **Transient gestures** | `App.tsx` refs (`interactRef`, `pinchRef`, `pointersRef`, `marqueeRef`, `guidesRef`, `snapAnchorRef`, `dropTargetRef`, `laserTrailRef`) | — | Properly kept out of React state during 60fps pointer moves. |
| **Renderer settings & cache** | `useBoardStore` (`theme`, `sketchMode`, `canvasFont`) | Module globals in `src/utils/renderer.ts` (`FAST_RENDER`, `SKETCH_MODE`, `IMG_CACHE`, `ON_IMAGE_LOAD`) | `theme`, `gridMode`, `font` passed as args; `FAST_RENDER` and `SKETCH_MODE` are global singletons. |
| **Persistence & Undo** | `useBoardStore.ts` (`history[]`, `scheduleSave`) | — | All pages serialized together into one `localStorage` key; `history` stores serialized `elements` JSON for the active page only. |

**Subscription leak note (`src/App.tsx:59`):** Despite the comment *"Atomic Zustand selectors (UI chrome re-renders ONLY when its own slice changes)"* at `src/App.tsx:52`, line 59 calls `const store = useBoardStore();` with no selector, subscribing `App` to **all** Zustand state changes (including `camera` and `elements`).

---

## 3. Performance Baseline

### Environment & Methodology
- **Hardware / OS:** `arm64 Apple M3`, `16 GB` RAM, macOS (`Node v20.20.2`).
- **Build check:** `npx vite build` succeeded in `1.82s` (`dist/assets/index-m0wImwYY.js`: `660.50 kB` / `195.67 kB` gzip; `dist/assets/index-Zu894kub.css`: `24.30 kB` / `5.66 kB` gzip). `npm run lint` (`tsc --noEmit`) and `tsc -b` failed with 11 errors.
- **Measurement method:** Pure TypeScript modules (`geometry.ts`, `autoLayout.ts`, `exportSvg.ts`, `renderer.ts`, `templates.ts`, `useBoardStore.ts`) were bundled with `esbuild` into temporary scratch scripts and executed in Node (`performance.now()`, 10–25 iterations per fixture). `drawElement` JS overhead was measured against a no-op Canvas2D context stub (isolating JS traversal/path/text-wrap CPU cost from browser GPU rasterization).
- **Live Browser Profiling:** **Blocked/unavailable** in this environment (Chrome remote debugging port inactive — `DevToolsActivePort` ENOENT; sandboxed headless Chrome failed with `net::ERR_ACCESS_DENIED`). Browser FPS, GPU rasterization, and React commit counts are therefore marked **Inferred** where not directly measured in Node, with a concrete browser verification procedure in Section 7.

### Measured Micro-Benchmarks & Scaling Table

| Scenario / Fixture | Status | Median | p95 | Size / Notes |
|---|---|---:|---:|---|
| **100 elements** — `getBounds` (all) | Measured (Node) | `0.025 ms` | `0.196 ms` | Baseline |
| **100 elements** — `hitTestElement` (worst-case miss) | Measured (Node) | `0.053 ms` | `0.272 ms` | Linear scan |
| **100 elements** — `findNearestAnchor` (miss) | Measured (Node) | `0.064 ms` | `0.262 ms` | Scans `4N` anchors |
| **100 elements** — Smart-guide scan | Measured (Node) | `0.133 ms` | `0.376 ms` | `O(N)` per pointermove |
| **100 elements** — `drawElement` JS overhead (Clean / Sketch) | Measured (Node stub) | `0.171 ms` / `0.328 ms` | `2.939 ms` / `0.909 ms` | Excludes GPU raster |
| **100 elements** — `JSON.stringify` / `exportElementsToSvg` | Measured (Node) | `0.090 ms` / `0.156 ms` | `0.105 ms` / `0.365 ms` | `33.1 KB` JSON (`1.89 MB` @ 60x history); `16.1 KB` SVG |
| **1,000 elements** — `getBounds` (all) | Measured (Node) | `0.023 ms` | `0.243 ms` | Fast for boxes; scales with point count on strokes |
| **1,000 elements** — `hitTestElement` (worst-case miss) | Measured (Node) | `0.111 ms` | `0.566 ms` | — |
| **1,000 elements** — `findNearestAnchor` (miss) | Measured (Node) | `0.227 ms` | `0.718 ms` | — |
| **1,000 elements** — Smart-guide scan | Measured (Node) | `1.020 ms` | `1.490 ms` | Runs every `pointermove` when `!snap` |
| **1,000 elements** — `drawElement` JS overhead (Clean / Sketch) | Measured (Node stub) | `0.822 ms` / `1.308 ms` | `0.934 ms` / `1.375 ms` | Excludes GPU raster |
| **1,000 elements** — `JSON.stringify` / `exportElementsToSvg` | Measured (Node) | `0.886 ms` / `0.807 ms` | `1.026 ms` / `1.081 ms` | `323.3 KB` JSON (`18.5 MB` @ 60x history); `158.4 KB` SVG |
| **5,000 elements** — `getBounds` (all) | Measured (Node) | `0.129 ms` | `0.559 ms` | Called per frame in culling loop (`App.tsx:419-424`) |
| **5,000 elements** — `hitTestElement` (worst-case miss) | Measured (Node) | `0.550 ms` | `0.623 ms` | Runs on `pointerdown` and `dblclick` |
| **5,000 elements** — `findNearestAnchor` (miss) | Measured (Node) | `0.493 ms` | `0.891 ms` | Runs on `pointermove` for lines/arrows |
| **5,000 elements** — Smart-guide scan | Measured (Node) | `0.279 ms` | `5.409 ms` | Runs every drag `pointermove`; p95 consumes ~32% of 16.6 ms budget |
| **5,000 elements** — `syncBoundConnectors` | Measured (Node) | `0.254 ms` | `0.371 ms` | Allocates `new Map(els)` per call |
| **5,000 elements** — `drawElement` JS overhead (Clean / Sketch) | Measured (Node stub) | `1.307 ms` / `5.060 ms` | `1.976 ms` / `5.162 ms` | Sketch jitter + double stroke is ~3.9x slower in JS alone |
| **5,000 elements** — `JSON.stringify` / `exportElementsToSvg` | Measured (Node) | `4.707 ms` / `4.221 ms` | `10.566 ms` / `7.865 ms` | `1.63 MB` JSON (`93.21 MB` @ 60x history); `804.3 KB` SVG |
| **Offscreen vs Dense (5,000 els)** — JSON payload | Measured (Node) | — | — | Offscreen: `1.64 MB`; Dense: `1.63 MB` (culling skips draw, not JSON/history/guides) |
| **Nested Auto Layout (460 els: 10 outer × 5 inner)** | Measured (Node) | `2.353 ms` | `4.474 ms` | Runs on every `pointermove` during frame/child resize |
| **Nested Auto Layout (1,460 els: 10 outer × 5 inner)** | Measured (Node) | `6.181 ms` | `33.087 ms` | **Exceeds 16.6 ms frame budget** (`2x` frame drop) |

### Key Performance Observations
- **Idle CPU (`src/App.tsx:620-628`):** The `rAF` loop only calls `render()` when `dirtyRef.current` is true, except when `laserTrailRef.current.length > 0` (which intentionally keeps `dirtyRef = true` for 750 ms while the laser trail fades). Idle CPU is therefore expected to be near zero (**Inferred** from `App.tsx:620-628`).
- **Auto Layout bottleneck (`src/utils/autoLayout.ts`):** At 1,460 nested elements, `applyAutoLayout` hits `33.09 ms` p95 because it calls `els.filter(...)` per frame (`O(F*N)`) and `getDescendantIds(els, child.id)` + `els.forEach(...)` for every nested frame (`O(F_nested * depth * N)`), and `App.tsx:926, 969` invokes `applyAutoLayout(els)` on every `pointermove` while resizing.
- **Dense vs Offscreen boards:** Viewport culling (`App.tsx:419-424`) prevents offscreen `drawElement` calls, so panning an offscreen board avoids Canvas rasterization cost, **but** smart guides, `findNearestAnchor`, `getBounds`, `JSON.stringify` history, and `localStorage` serialization still scale with total element count `N`. Note also that dense visible `wf-mf-*` boards on a real 2x DPR canvas (`dpr = Math.min(devicePixelRatio, 2)`) will incur significantly higher GPU/Skia text and shadow rasterization time than the Node JS-overhead numbers above (**Inferred**).

---

## 4. Findings

### F-01: TypeScript Build Fails (11 Errors) Masking 4 Runtime Bugs in Auto Layout & Command Palette
- **Severity:** Critical | **Confidence:** High | **Effort:** Small
- **Location:** `src/App.tsx:559-560, 1006, 1162, 2052-2075, 2083, 2126, 2583` (vs `src/utils/autoLayout.ts:325-393`, `src/components/EditorUI.tsx:103-110`, `src/types/canvas.ts:35`)
- **Evidence:** Running `npm run lint` (`tsc --noEmit`) and `npx tsc -b` both exit non-zero with 11 errors in `src/App.tsx` (while `vite build` succeeds only because esbuild strips types):
  1. **Drop indicator broken (`App.tsx:559-560`):** Reads `dt.barX1`, `dt.barY1`, `dt.barX2`, `dt.barY2`, whereas `computeDropTarget` (`autoLayout.ts:325-330`) returns `dt.indicator: { x1, y1, x2, y2 }`. `dt.barX1` evaluates to `undefined`.
  2. **Auto Layout drop throws `TypeError` (`App.tsx:1006`):** Calls `placeElementsInFrameSlot(committed, topMovedIds, ...)` passing `string[]`, while `placeElementsInFrameSlot` (`autoLayout.ts:386`) calls `draggedIds.has(e.id)` expecting `Set<string>`. Reproduced in Node: `TypeError: draggedIds.has is not a function`. Because `onPointerUp` throws before line 1047 (`interactRef.current = null`), the pointer interaction state becomes stuck.
  3. **Child Layout UI unreachable (`App.tsx:2083, 2126`):** `const pos: ChildLayoutPosition = selectedEl.layoutPosition || 'auto'` checks `pos === 'auto'`, but `ChildLayoutPosition` (`canvas.ts:35`) is `'flow' | 'absolute'` and `adoptFrameChildren`/`placeElementsInFrameSlot` set `'flow'`. Thus `Main Axis Sizing` (`flexGrow`), `Align Self`, and `Order in Frame` controls never render for flow children.
  4. **Slider props & Command Palette mismatch (`App.tsx:2052-2075, 2583`):** Gap/Padding `AriaSlider` calls pass nonexistent `label`, `step`, `unit`, `onChangeEnd` props (missing `aria-label` and never calling `commitHistory()` on release); `App.tsx:2583` calls `insertWireframe(w)` with a `WireframeDef` object instead of `w.id`, so inserting any wireframe via `Cmd/Ctrl+K` silently fails (`WIREFRAMES.find(w => w.id === defId)` returns `undefined`). Also `flexGrow` is typed `0 | 1` (`canvas.ts:119`) vs `number` in `updateChildLayout` (`App.tsx:1148, 1162`).
- **Affected Workflow:** Production builds (`npm run build`), dragging items into Auto Layout frames, editing Auto Layout child sizing/alignment, adjusting Gap/Padding sliders, inserting widgets via Command Palette.
- **Proposed Change:**
  - Read `dt.indicator.{x1,y1,x2,y2}` in `App.tsx:559-560`.
  - Pass `new Set(topMovedIds)` at `App.tsx:1006` (and wrap `onPointerUp` cleanup in `try/finally` so `interactRef.current` always resets).
  - Normalize `ChildLayoutPosition` to `'flow' | 'absolute'` throughout `App.tsx:2083, 2104, 2126`.
  - Either extend `AriaSlider` in `EditorUI.tsx` to accept optional `label`, `step`, `unit`, `onChangeEnd` or pass `aria-label` and commit via `onChange` / `PointerUp`; pass `w.id` at `App.tsx:2583`.
- **Trade-offs:** Minimal; purely aligns callers with existing module contracts.
- **Acceptance Check:** `npm run lint` and `npm run build` exit `0`; dropping a rectangle onto an Auto Layout frame renders the insertion bar, places the child without console errors, displays Child Layout controls (`Fill Container`, `Align Self`, `Earlier/Later`), and inserting a widget from `Cmd/Ctrl+K` places it on canvas.

---

### F-02: Whole-Board JSON Snapshot History, Single-Key Storage Quota Risk, & Lost Undo Across Page Switches
- **Severity:** High | **Confidence:** High | **Effort:** Medium
- **Location:** `src/store/useBoardStore.ts:41-52, 173-179, 204-213, 274-301`
- **Evidence:**
  - `history: string[]` stores up to 60 full `JSON.stringify(elements)` snapshots. At 5,000 elements, one snapshot is `1.63 MB` (`4.71 ms` med / `10.57 ms` p95) → `~93.2 MB` memory for 60 steps.
  - `persistFromState` serializes **all pages** (`pages: syncedPages`) into one `localStorage` entry (`wireboard-pro-v1`) on a `350 ms` timeout (`scheduleSave`). Embedded images use `FileReader.readAsDataURL` (`App.tsx:143`), which inflates payload size by ~33% per image. When the ~5 MB `localStorage` quota is exceeded, `useBoardStore.ts:48-50` catches and ignores the error silently—leaving the user believing auto-save works while edits are lost on refresh.
  - `setCamera` (`useBoardStore.ts:173-179`) calls `persistFromState(get())`, re-serializing all elements across all pages whenever panning/zooming settles.
  - `switchPage` (`useBoardStore.ts:288-289`) resets `history: [JSON.stringify(target.elements)], historyIdx: 0`. Reproduced in Node: switching Page 1 → Page 2 → Page 1 wiped Page 1's undo stack (`historyLengthAfterSwitchBackToPage1: 1`).
  - No `pagehide`/`beforeunload` listener flushes pending `saveTimer`, so reloading within 350 ms drops the latest edit.
- **Affected Workflow:** Multi-page flows, large boards (>1,000 elements or boards with images), pan/zoom responsiveness after wheel settle, reload reliability.
- **Proposed Change:**
  1. Store per-page undo/redo stacks (or structural object references with `structuredClone`/immutable copy instead of 60 `JSON.stringify` strings).
  2. Persist board data in IndexedDB (async, no 5 MB synchronous string block) or separate metadata/camera from element pages, and surface a non-blocking toast/banner when storage writes fail.
  3. Flush pending saves on `visibilitychange` / `pagehide`.
- **Trade-offs:** IndexedDB is asynchronous (requires an async hydration gate or brief initial loading state), whereas keeping per-page object-array history in memory is immediate and low-risk.
- **Acceptance Check:** Switching Page 1 → Page 2 → Page 1 preserves Page 1 undo/redo; mocking `localStorage.setItem` to throw `QuotaExceededError` triggers a visible warning banner; reloading immediately after an edit preserves the edit.

---

### F-03: Vector SVG Export Drops Text, Images, Arrowheads, Shapes, Widgets, & Hidden Filtering
- **Severity:** High | **Confidence:** High | **Effort:** Medium
- **Location:** `src/utils/exportSvg.ts:1-37`; related: `src/utils/ungroup.ts:6-345`
- **Evidence:**
  - Inspected `exportSvg.ts:15-33` and verified in Node against `[text, curved arrow, image, wf-button, hidden rect]`:
    - `hidden: true` elements are exported (`hasTextTag: false`, `excludesHiddenElement: false`).
    - `text`, `sticky`, `callout`, `frame`, `image`, `diamond`, `triangle`, and all 75 `wf-*` widgets fall into the final `return <rect .../>` branch (`exportSvg.ts:32`) with `fill="#ffffff"` when `fill === 'transparent'`.
    - `line` and `arrow` always export a straight `<line>` ignoring `connectorStyle` (`curved`/`elbow`) and `arrowHead` (`arrow`/`double`/`dot`/`diamond`).
    - `pen-arrow` omits arrowheads.
  - Relatedly, `ungroupWireframe` (`ungroup.ts:294-303`) decomposes 22 specific types and uses a generic outer box + text fallback for all 7 device frames (`wf-phone`, `wf-browser`, etc.) and ~50 other `wf-*` widgets (verified in Node: `wf-phone` → `['rect', 'text']`).
- **Affected Workflow:** Exporting boards to Vector SVG for stakeholder handoff or design tool import; ungrouping core wireframes to customize internal parts.
- **Proposed Change:**
  - Filter `el.hidden` upfront in `exportElementsToSvg`.
  - Share path/geometry helpers between `renderer.ts` and `exportSvg.ts` for `diamond`, `triangle`, `callout`, `curved`/`elbow` connector paths, arrowheads (`<marker>` or inline polygons), `<text>` with line wrapping, `<image href="...">`, and SVG rendering of `wf-*` components (either via shared SVG primitive builder or reusing `ungroupWireframe` decomposition).
- **Trade-offs:** Full `wf-*` parity in `exportSvg.ts` duplicates rendering logic unless `renderer.ts` and `exportSvg.ts` emit from a shared intermediate primitive list (e.g., `toPrimitives(el)`).
- **Acceptance Check:** Exported SVG of the default `mobile` template contains `<text>`, `<path>` arrowheads, `<polygon>`/`<rect>` primitives for phones/buttons/charts, and zero hidden elements (`hidden: true` omitted).

---

### F-04: Inconsistent Delete, Duplicate, & Connector Binding Cleanup Corrupts Graph & Frame State
- **Severity:** High | **Confidence:** High | **Effort:** Small
- **Location:** `src/App.tsx:222-233` (Keyboard Delete), `2284-2302` (Duplicate), `2326-2335` (Toolbar Delete), `2605-2615` (Layers Delete); `src/utils/geometry.ts:95-115` (`syncBoundConnectors`)
- **Evidence:**
  1. **Three divergent delete implementations:**
     - Keyboard `Delete`/`Backspace` (`App.tsx:224-228`) skips `el.locked`, clears `parentFrameId` on orphaned children, and calls `applyAutoLayout` + `syncBoundConnectors`.
     - Toolbar Delete (`App.tsx:2328-2331`) deletes **locked** elements too, leaves dangling `parentFrameId`, and never calls `applyAutoLayout` or `syncBoundConnectors`.
     - Layers panel Delete (`App.tsx:2607-2612`) deletes **locked** elements too.
  2. **Broken Duplicate (`App.tsx:2284-2302`):** Shifts `c.x += 24; c.y += 24` and `c.points`, and remaps `c.groupId`, **but** does not shift `c.x2`/`c.y2` (warping duplicated lines/arrows), does not clear or remap `startBind`/`endBind` (copied connectors snap back to the original shapes), and does not clear or remap `parentFrameId` (duplicated child stays bound to original Auto Layout frame).
  3. **Dangling `startBind`/`endBind` (`geometry.ts:95-115`):** Reproduced in Node: deleting `b1` leaves `arr.startBind = { id: 'b1', anchor: 'right' }` indefinitely on `arr` instead of clearing orphaned bindings.
- **Affected Workflow:** Deleting locked frames or containers, duplicating connectors or Auto Layout frames/children, undo after deletion.
- **Proposed Change:** Extract one pure transaction helper `deleteElements(els, ids)` (respecting `locked`, clearing orphaned `parentFrameId` and dangling `startBind`/`endBind`, running `applyAutoLayout` + `syncBoundConnectors`) and one `duplicateElements(els, ids)` (offsetting `x2`/`y2`, remapping `groupId`/`parentFrameId`/`startBind`/`endBind` for items inside the duplicated set and clearing external `parentFrameId`/`bind` refs).
- **Trade-offs:** Low; eliminates 3 copies of fragile mutation code.
- **Acceptance Check:** Unit tests verify (1) locked elements survive Keyboard, Toolbar, and Layers delete; (2) deleting a bound box clears `startBind`/`endBind` on the connector; (3) duplicating a connected pair + arrow preserves relative geometry and binds the copied arrow to the copied boxes.

---

### F-05: O(N) Interaction Scans & O(F × N) Nested Auto Layout Reflow Exceed Frame Budget at Scale
- **Severity:** Medium | **Confidence:** High | **Effort:** Medium
- **Location:** `src/utils/autoLayout.ts:106, 166-168, 227-229, 292-294`; `src/App.tsx:847-881, 926, 969`; `src/utils/geometry.ts:74-93`
- **Evidence:**
  - `applyAutoLayout` runs `els.filter(...)` per frame and `getDescendantIds(els, child.id)` + `els.forEach(...)` inside every nested frame's child loop. Measured in Node on 1,460 nested elements: **`6.181 ms` median / `33.087 ms` p95** — and `App.tsx:926, 969` executes it synchronously on every `pointermove` during resize.
  - Smart-guide snapping (`App.tsx:853-880`) scans all `N` elements and calls `getBounds(other)` on every `pointermove` during drag (`5.409 ms` p95 at 5,000 elements).
  - `findNearestAnchor` (`geometry.ts:74-93`) checks `4N` anchors across all `N` elements on every `pointermove` when drawing/resizing connectors (`0.891 ms` p95 at 5,000 elements).
  - `syncBoundConnectors` rebuilds `new Map<string, CanvasElement>()` on every call (`App.tsx:897, 927, 970`), and `drawElement` sketch mode (`renderer.ts:15-24, 39-65`) doubles stroke calls and computes `Math.sin` jitter per corner (`5.060 ms` JS overhead at 5,000 elements vs `1.307 ms` clean).
- **Affected Workflow:** Resizing nested Auto Layout frames; dragging elements on 1,000–5,000 element boards; drawing connectors on large boards.
- **Proposed Change:**
  1. Pre-index `childrenByParent: Map<string, CanvasElement[]>` once per `applyAutoLayout` call (eliminating `O(F*N)` scans and repeated `getDescendantIds` traversals).
  2. Cache world bounds (`WeakMap<CanvasElement, Bounds>` or dirty-flagged cache invalidated on mutation) and restrict smart-guide / anchor candidates to elements intersecting the visible viewport (or a lightweight grid spatial hash only if boards >2,000 visible elements require it).
  3. Skip `applyAutoLayout` on intermediate `pointermove` ticks if `els.length > 500` or throttle to once per `rAF` frame.
- **Trade-offs:** Pre-indexing `childrenByParent` in `applyAutoLayout` adds ~20 lines with zero architectural risk; spatial indexing is only warranted once viewport filtering proves insufficient.
- **Acceptance Check:** Benchmark `applyAutoLayout` on the 1,460-element nested fixture drops below `< 2 ms` p95; dragging a single element in a 5,000-element board with smart guides stays `< 1.5 ms` p95 JS time.

---

### F-06: Split State Ownership, Broad Store Subscription, & Unbounded Image Cache
- **Severity:** Medium | **Confidence:** High | **Effort:** Medium
- **Location:** `src/App.tsx:52-77, 1344-1359`; `src/utils/renderer.ts:4-8, 27-29, 328-334`; `src/store/useBoardStore.ts:116-143`
- **Evidence:**
  - `App.tsx:59` calls `const store = useBoardStore();` (unscoped), causing the entire `App` component and all toolbars/drawers to re-render whenever `camera`, `elements`, or `selectedIds` change—contradicting the atomic selector pattern on lines 53–58.
  - `renderer.ts` stores `FAST_RENDER`, `SKETCH_MODE`, and `IMG_CACHE` in module-level globals. `IMG_CACHE` (`Map<string, HTMLImageElement>`) never evicts entries when images are deleted, boards are cleared, or pages are switched.
  - `App.tsx` duplicates `elements`, `camera`, `selectedIds`, `theme`, `gridMode`, and `editingId` across Zustand, React state, and 8 `useRef`s, with direct DOM mutation of `zoomLabelRef.current.textContent`.
- **Affected Workflow:** React commit overhead during zoom/pan settle and editing; memory retention across image-heavy multi-page sessions; testability of canvas interactions.
- **Proposed Change:**
  1. Remove unscoped `useBoardStore()` at `App.tsx:59`; use `useBoardStore.getState()` inside event handlers and atomic selectors for UI slices (or split `CanvasViewport` from `EditorChrome`).
  2. Pass `fastRender` and `sketchMode` via a render-options argument to `drawElement` instead of module globals, and prune `IMG_CACHE` entries not referenced by any page on board clear / page delete (or cap via LRU).
- **Trade-offs:** Splitting `CanvasStage` and `EditorChrome` reduces `App.tsx` coupling and makes React commit isolation verifiable in React DevTools Profiler.
- **Acceptance Check:** React DevTools Profiler shows zero re-renders of the top/left/library toolbars during canvas wheel zoom or pointer drag; deleting an image element and switching pages releases unreferenced `HTMLImageElement` cache entries.

---

### F-07: Pointer-Cancel, Escape, & Hidden-Element Bounds Edge Cases
- **Severity:** Medium | **Confidence:** High | **Effort:** Small
- **Location:** `src/App.tsx:107-122, 197-219, 646-650, 1346`
- **Evidence:**
  - `onPointerCancel={onPointerUp}` (`App.tsx:1346`) commits in-progress `draw` or `move` gestures as completed edits instead of cancelling/restoring `origMap` or discarding the partial stroke.
  - `e.currentTarget.setPointerCapture(e.pointerId)` (`App.tsx:648`) has no `try/catch` (can throw `NotFoundError` for synthetic/cancelled pointers).
  - Pressing `Escape` (`App.tsx:214-219`) does not abort an active `draw`/`move`/`resize` gesture, and `onKeyDown` returns early on `tag === 'TEXTAREA'` (`App.tsx:198`), so pressing `Escape` inside the inline text editor (`App.tsx:1362-1370`) neither commits nor cancels editing.
  - `fitContent` (`App.tsx:114-119`) includes `el.hidden === true` elements when framing the viewport.
- **Affected Workflow:** Touch/stylus palm-rejection (`pointercancel`), inline text editing, keyboard cancellation, Fit Content on boards with hidden layers.
- **Proposed Change:** Handle `onPointerCancel` separately (restore `origMap` or remove in-progress `it.id` element and reset `interactRef`/`pinchRef`); handle `Escape` and `Cmd/Ctrl+Enter` inside the inline `<textarea>`; filter `!el.hidden` in `fitContent`.
- **Acceptance Check:** Firing a synthetic `pointercancel` mid-draw leaves `elements` unchanged; pressing `Escape` inside inline text editing closes the editor; `fitContent` ignores hidden elements.

---

### F-08: Documented Workflows & Store Capabilities Missing or Incomplete in UI
- **Severity:** Medium | **Confidence:** High | **Effort:** Medium
- **Location:** `README.md:9-10`, `src/data/templates.ts:39, 50`, `src/store/useBoardStore.ts:61, 78, 130, 170`, `src/App.tsx:7, 1242-1259, 1325-1337, 2623-2640`
- **Evidence (Verified Absence):**
  - **PNG (2x HiDPI) export:** Claimed in `README.md:10` and `templates.ts:50` (`• Export PNG / SVG`), but `grep` across `src/` finds zero calls to `toDataURL` or `toBlob`. `AriaModal` at `App.tsx:2623-2640` only renders **Download Vector SVG** and **Download JSON Backup**.
  - **JSON backup restore/import:** `README.md:10` claims *JSON backup/restore*, and `App.tsx:2630-2636` downloads JSON, but `<input type="file" accept="image/*" />` (`App.tsx:1329`) only accepts images and no JSON import handler or validation exists in `App.tsx` or `useBoardStore.ts`.
  - **Corner Minimap:** `README.md:6` advertises a *corner Minimap*; `useBoardStore.ts:61, 78, 130, 170` defines `showMinimap` / `toggleMinimap` and `App.tsx:7` imports `Map as MapIcon`, but neither is rendered anywhere in `App.tsx`.
  - **Freehand Pen Arrow (`pen-arrow`) & `line` tools:** `ToolType` (`canvas.ts:5, 13`) defines `'pen-arrow'` and `'line'`, `renderer.ts` draws them, and `templates.ts:39` tells users *"Try the dashed pen-arrow tool (K)!"*, yet `tools` (`App.tsx:1242-1259`) omits both `pen-arrow` and `line`, and key `K` is bound to `'laser'` (`App.tsx:249`).
  - **Duplicate shortcut conflict:** `App.tsx:248` maps `'9': 'sticky'` and `'e': 'eraser'`, while the toolbar shows `Pen (3)`, `Line / Arrow (7)`, `Eraser (E)` — acceptable, though `K` conflicts with the template's `pen-arrow (K)` copy.
- **Affected Workflow:** Exporting raster PNGs for docs/slides, restoring saved `.json` backups, navigating large boards with a minimap, accessing the advertised freehand arrow tool.
- **Proposed Change:** Either implement PNG 2x HiDPI export + JSON import (with schema validation) + `pen-arrow` tool button + Minimap (or remove dead `showMinimap`/`MapIcon` and align `README.md` and `templates.ts` copy with actual shipped tools). Classify Minimap and reusable components/prototype links as **optional product investments** rather than core fixes.
- **Acceptance Check:** Every capability listed in `README.md` and starter template sticky notes maps 1:1 to a working UI control and passes an end-to-end smoke check.

---

### F-09: Canvas Screen-Reader Inaccessibility, Keyboard Navigation, Browser Zoom, & Focus Gaps
- **Severity:** Medium | **Confidence:** High | **Effort:** Medium
- **Location:** `src/App.tsx:196-256, 631-644, 1339-1370, 2480-2525, 2560-2620`; `src/components/EditorUI.tsx:175-186`
- **Evidence:**
  - **Canvas accessibility:** `<canvas>` (`App.tsx:1339-1347`) has no `role`, `aria-label`, `tabIndex`, or assistive live region. Keyboard-only and screen-reader users cannot focus, traverse, read, or move elements on the canvas.
  - **Layers panel semantics (`App.tsx:2487-2501`):** Layer rows are `<div onClick={...}>` elements with nested `<button>`s and no `tabIndex`, `role`, or `onKeyDown` (`Enter`/`Space`), making layer selection unreachable via keyboard `Tab`.
  - **Command Palette options (`App.tsx:2598-2615`):** Rendered as plain `<button>`s inside `AriaModal` without listbox arrow-key navigation or `Enter`-to-run from the search box.
  - **Focus restoration:** `startEdit` (`App.tsx:634`) focuses `editorRef` via `setTimeout(..., 20)`, but `commitEdit` (`App.tsx:637-644`) does not return focus to the canvas or triggering element. Inline `<textarea>` is anchored at `fixed top-1/2 left-1/2` rather than near the edited element.
  - **Browser zoom collision:** `onWheel` (`App.tsx:1351`) handles `ctrlKey || metaKey` wheel zoom, but `onKeyDown` (`App.tsx:196-256`) does not intercept `Cmd/Ctrl + +/-/0`, allowing browser page zoom to scale the fixed floating toolbars while canvas DPR/viewport shifts independently.
  - **Touch usability:** Top (`App.tsx:1379`) and bottom (`App.tsx:1571`) toolbars use horizontal `overflow-x-auto` (`touch-pan-x`) with `max-w-[calc(100vw-150px)]`, and bottom-left zoom/undo islands (`App.tsx:2343`) shift to `bottom-16` on narrow screens (`<640px`), while the Layers panel (`left-16`, `w-60` at `App.tsx:2472`) can overlap the left edge of narrow viewports (<380 px).
- **Affected Workflow:** Keyboard-only wireframing, screen-reader accessibility, mobile/tablet ergonomics, `Cmd/Ctrl + +/-` zoom expectation.
- **Proposed Change:**
  1. Convert Layers panel rows to accessible buttons/listbox items (`ListBox`/`ListBoxItem` from `EditorUI.tsx` or semantic `<button>` with `aria-selected`), and use `ListBox` / arrow-key handling in the Command Palette.
  2. Add `role="application"` + `aria-label` + keyboard arrow-nudge (`ArrowUp/Down/Left/Right`, `Shift` = 16px) for selected elements and `Cmd/Ctrl + =/-/0` zoom shortcuts.
  3. Restore focus on `commitEdit`, and position the inline text editor using `worldToScreen(el.x, el.y, cam)`.
- **Acceptance Check:** Full keyboard traversal (`Tab` + arrows) works across toolbars, Layers panel, and Command Palette; `Arrow` keys nudge selected canvas elements; `Cmd/Ctrl + +/-/0` zooms the canvas without triggering browser chrome zoom.

---

### F-10: Bundle Weight & Duplicate Font Stylesheet Injection
- **Severity:** Low | **Confidence:** High | **Effort:** Small
- **Location:** `index.html:7`, `src/App.tsx:125-137`, `package.json:12-18`, `vite.config.ts`
- **Evidence:**
  - `npx vite build` emits a single `660.50 kB` JS bundle (`195.67 kB` gzip), triggering Vite's >500 kB chunk warning. `package.json` includes both `@tabler/icons-react` (`^3.26.0`) and `lucide-react` (`^0.460.0`), while `src/App.tsx` imports only from `lucide-react` and hand-codes two Tabler SVGs inline (`App.tsx:1103-1115`).
  - `index.html:7` statically loads the 5 Google Fonts CSS stylesheet, and `App.tsx:125-134` injects a second `<link id="wireboard-hand-font">` with the identical URL on mount.
- **Affected Workflow:** Initial page load & offline/restricted-network startup.
- **Proposed Change:** Remove the unused `@tabler/icons-react` dependency and duplicate `<link>` injection in `App.tsx:125-134`; split `WIREFRAMES` + `ungroupWireframe` or `exportSvg` via dynamic `import()` if bundle size remains a priority.
- **Acceptance Check:** Unused dependency removed cleanly; only one font `<link>` exists in `<head>`; main chunk size drops below 500 kB if library/export code is lazy-loaded.

---

### F-11: Unvalidated `localStorage` Hydration Can Crash on Malformed or Legacy Saved Data
- **Severity:** Medium | **Confidence:** High | **Effort:** Small
- **Location:** `src/store/useBoardStore.ts:28-38, 108-112`
- **Evidence:** `loadSavedBoard` only checks `!parsed || !Array.isArray(parsed.pages) || parsed.pages.length === 0`. If a saved page lacks `elements` (`!Array.isArray(p.elements)`), has malformed elements (missing `id`, `type`, or non-finite `x`/`y`/`w`/`h`), or has `camera.zoom <= 0` / `NaN`, `App.tsx` (`getBounds`, `drawElement`, division by `cam.zoom` in `screenToWorld`) can produce `NaN` transforms or runtime exceptions on startup.
- **Affected Workflow:** Loading boards from older/corrupted `localStorage` data or future JSON imports.
- **Proposed Change:** Add a lightweight sanitizer `sanitizeBoardState(raw)` in `useBoardStore.ts` validating `pages`, `elements` (`id`, `type`, finite `x/y/w/h`), and clamping `camera.zoom` to `[0.15, 4]`.
- **Acceptance Check:** Seeding `localStorage` with `pages: [{ id: 'p1', name: 'Bad', elements: null, camera: { x: 0, y: 0, zoom: 0 } }]` recovers cleanly without throwing or producing `NaN`.

---

## 5. Architecture Extraction Plan (Incremental)

Rather than a broad rewrite, the highest-leverage extractions isolate pure logic from `src/App.tsx` (currently 2,647 lines):

1. **`src/utils/boardOps.ts` (New — Small, Immediate):**
   - *Responsibilities:* `deleteElements(els, ids)`, `duplicateElements(els, ids)`, `alignElements(els, ids, mode)`, `reorderZIndex(els, ids, 'front' | 'back')`.
   - *Call sites:* Keyboard `Delete`, Toolbar `Delete`, Layers `Delete`, `AriaMenu` (`duplicate`, `front`, `back`), `alignSelected` in `App.tsx`.
   - *Preserves:* Lock protection, Auto Layout child detachment/reflow, connector binding sync, and group ID remapping.
2. **`src/components/CanvasStage.tsx` (New — Medium, Next):**
   - *Responsibilities:* `<canvas>` element, DPR sizing, `rAF` loop, pointer/wheel/pinch/drag/resize/marquee handlers, and inline text editor.
   - *Call sites:* Rendered inside `App.tsx`.
   - *Preserves:* Zero-React-render 60fps gesture path via refs while decoupling UI chrome (`EditorChrome`) from `elements`/`camera` store subscriptions.
3. **`src/utils/svgPrimitives.ts` (Optional Shared Layer — Medium, Next):**
   - *Responsibilities:* Shared geometry/path generator used by both `exportSvg.ts` and `ungroup.ts` (and optionally `renderer.ts`) so SVG export and wireframe ungrouping stay consistent.

---

## 6. Regression Coverage (Minimal High-Value Suite)

No test runner is currently configured (`package.json` has no `test` script). Adding **Vitest** (zero-config with existing Vite) + 1 browser E2E smoke test covers the highest-risk paths:

| Check | Level | Protects Against |
|---|---|---|
| **1. Type-check gate (`npm run lint`)** | Static CI | Prevents interface drift like `DropTargetInfo.indicator` vs `barX1`, `ChildLayoutPosition` `'flow'` vs `'auto'`, and `AriaSlider` prop mismatches (`F-01`). |
| **2. Auto Layout unit tests (`autoLayout.ts`)** | Unit (`vitest`) | Tests `computeDropTarget` + `placeElementsInFrameSlot` with `Set<string>`, nested `vertical`/`horizontal`/`wrap` `hug` reflow, and `flexGrow` distribution (`F-01`, `F-05`). |
| **3. Board mutation transaction tests (`boardOps.ts` / `geometry.ts`)** | Unit (`vitest`) | Tests `deleteElements` respecting `locked` + detaching children + clearing dangling `startBind`/`endBind`, and `duplicateElements` offsetting `x2`/`y2` and remapping `groupId`/`parentFrameId` (`F-04`). |
| **4. Store persistence & multi-page tests (`useBoardStore.ts`)** | Store (`vitest`) | Tests per-page undo/redo survival across `switchPage`, `sanitizeBoardState` on malformed `localStorage` data, and `QuotaExceededError` handling (`F-02`, `F-11`). |
| **5. SVG export comparison test (`exportSvg.ts`)** | Unit / Snapshot (`vitest`) | Verifies `<text>`, `<image>`, curved/elbow `<path>`, arrowheads, and omission of `hidden: true` elements (`F-03`). |
| **6. Micro-benchmark script (1,460 nested Auto Layout + 5,000 elements)** | Perf Benchmark | Catches regressions in `applyAutoLayout`, `hitTestElement`, and smart-guide scans (`F-05`). |
| **7. Browser interaction smoke test (Playwright)** | E2E (Chromium) | Tests pan/zoom, drawing a rect + arrow bound to anchors, dropping into Auto Layout frame, `Cmd/Ctrl+K` insert, and zero console errors (`F-01`, `F-07`, `F-09`). |

---

## 7. Prioritized Roadmap

### Immediate Fixes (P0 — Unblock Build & Fix Runtime Crashes)
- **`F-01`**: Fix all 11 TypeScript errors in `src/App.tsx` (Auto Layout drop bar, `Set<string>` drop argument, `'flow'` child layout check, `AriaSlider` props, `insertWireframe(w.id)`).
- **`F-04`**: Unify `deleteElements` and `duplicateElements` and clean up dangling `startBind`/`endBind` in `syncBoundConnectors`.
- **`F-07`**: Handle `onPointerCancel` safely (revert instead of commit), wrap `setPointerCapture`, and support `Escape` in inline text editing.
- **`F-11`**: Add `sanitizeBoardState` validation in `loadSavedBoard`.

### Next Improvements (P1 — Reliability, Performance, & Core Workflows)
- **`F-02`**: Preserve per-page undo history across `switchPage`, flush pending saves on `pagehide`, surface storage quota errors, and reduce `JSON.stringify` churn (and move `setCamera` persistence out of element re-serialization).
- **`F-03`**: Upgrade `exportElementsToSvg` to exclude `hidden` elements and emit `<text>`, `<image>`, shapes, arrowheads, and curved/elbow connector paths.
- **`F-05`**: Pre-index `childrenByParent` in `applyAutoLayout` (`O(F+N)`), filter smart-guide/anchor candidates to the viewport, and memoize `getBounds`.
- **`F-06`**: Remove the unscoped `useBoardStore()` call in `App.tsx:59`, pass `fastRender`/`sketchMode` into `drawElement` cleanly, and bound `IMG_CACHE`.
- **`F-08` (Doc/UI Parity)**: Add JSON backup import/restore, expose `pen-arrow` & `line` or align `README.md` + `templates.ts` with actual tools, and remove dead `showMinimap`/`MapIcon` or implement them.
- **`F-09`**: Make Layers rows & Command Palette keyboard-accessible, intercept `Cmd/Ctrl + +/-/0`, and restore focus after inline editing.

### Larger Changes & Optional Product Investments (P2)
- **Architecture (`F-06`)**: Split `CanvasStage.tsx` from `EditorChrome` and introduce IndexedDB storage for large/image-heavy multi-page workspaces.
- **Bundle optimization (`F-10`)**: Remove unused `@tabler/icons-react` and duplicate font `<link>`, lazy-load `WIREFRAMES` and export/ungroup modules.
- **Optional Product Investments (Non-Bug Enhancements):**
  - *PNG (2x HiDPI) offscreen export* (render bounding-box scene to an offscreen `<canvas>` at 2x scale and call `toBlob`).
  - *Interactive corner Minimap* (wire existing `showMinimap` store flag).
  - *Reusable master components / instances* and *interactive prototype hotspot links* between frames/pages.

### Implementation-Ready Acceptance Criteria (Top 3 Immediate Items)
1. **Build & Auto Layout Drop (`F-01`):**
   - `npm run lint` and `npm run build` exit with code `0` and zero TypeScript errors.
   - Dragging a `rect` over an Auto Layout `frame` renders a visible `#6965db` insertion bar at `dt.indicator.{x1,y1,x2,y2}`, inserts the element into the frame on `pointerup` with zero console errors, and displays `Main Axis Sizing` / `Align Self` / `Order in Frame` controls when the child is selected.
   - Clicking any wireframe in `Cmd/Ctrl+K` inserts it at the viewport center.
2. **Safe Delete, Duplicate, & Connector Binding (`F-04`):**
   - Clicking Toolbar Delete or Layers Delete on a `locked: true` element leaves it untouched; deleting an unlocked Auto Layout frame clears `parentFrameId` on its children; deleting a box bound to an arrow clears `startBind`/`endBind` on the arrow without shifting its endpoint.
   - Duplicating two boxes and a bound arrow creates offset copies where the copied arrow's `x2`/`y2` are shifted by `(+24, +24)` and its `startBind`/`endBind` point to the copied boxes.
3. **Storage & Page History Integrity (`F-02`, `F-11`):**
   - Creating edits on Page 1, switching to Page 2, and switching back to Page 1 allows `Ctrl/Cmd+Z` to undo Page 1's edits.
   - Exceeding `localStorage` quota displays an error toast/alert instead of failing silently, and malformed `localStorage` entries fall back cleanly without runtime `NaN` or exceptions.

---

## 8. Verification Limits

### Commands & Checks Executed
- `npm run lint` (`tsc --noEmit`) — **Ran; failed** with 11 TypeScript errors in `src/App.tsx`.
- `npx tsc -b` — **Ran; failed** with the same 11 TypeScript errors.
- `npx vite build` — **Ran; succeeded** (`dist/assets/index-m0wImwYY.js` `660.50 kB`, `index-Zu894kub.css` `24.30 kB`).
- Node micro-benchmarks & correctness harness (`/Users/.../scratch/audit_node.mjs`, `audit_node2.mjs` using `esbuild`) — **Ran; succeeded** against pure TypeScript modules (`geometry.ts`, `autoLayout.ts`, `exportSvg.ts`, `ungroup.ts`, `renderer.ts` JS traversal stub, `templates.ts`, `wireframes.ts`, `useBoardStore.ts`).

### Unmeasured / Blocked Verification & Procedure
- **Browser profiling & live UI interaction:** Blocked because Chrome remote debugging was unavailable (`DevToolsActivePort` ENOENT) and sandboxed headless Chrome failed with `net::ERR_ACCESS_DENIED`.
- **Verification procedure for browser metrics once Chrome DevTools is active:**
  1. Run `npm run preview -- --port 4173 --host 127.0.0.1` and open `http://127.0.0.1:4173/` in Chrome (`1440×900`, record `window.devicePixelRatio`).
  2. **Idle CPU check:** Open Chrome DevTools Performance panel, record 3 seconds with zero input, and confirm `0` `Animation Frame Fired` / `Composite Layers` events occur.
  3. **Fixture seeding:** Via DevTools Console, populate `localStorage['wireboard-pro-v1']` with 100, 1,000, and 5,000 element boards (dense visible `wf-mf-product` + connectors, and offscreen spread) and reload.
  4. **Pan / Zoom / Drag frame times:** Start a Performance trace while performing 2 seconds each of wheel pan, `Ctrl+wheel` zoom, and dragging an element; compute median and p95 frame duration (`Frame` lane) and inspect `Evaluate Script` vs `Paint`/`Rasterize`.
  5. **React commit check:** Use React DevTools Profiler during wheel zoom and pointer drag to verify toolbar re-renders before and after removing the unscoped `useBoardStore()` call at `src/App.tsx:59`.
