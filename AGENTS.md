# FlapEmu - Developer & Agent Documentation

**Audience:** maintainers and AI coding agents.
Read `README.md` first for user-facing behavior, then this file for internal contracts and guardrails.

This project is intentionally simple at runtime: pure HTML/CSS/JavaScript, no
runtime framework, no build step. Dev-only tooling (Playwright, TypeScript, CI)
is separate and never shipped to consumers.
Preserve skeuomorphic quality and mechanical behavior when making changes.

---

## Core Principles

1. Keep the mechanical illusion intact (spool traversal, card thickness pulse, bezel shadow, lighting).
2. Keep architecture data-driven and centralized (normalize/pipeline/library modules).
3. Keep the published package framework-free, build-free, and runtime-dependency-free. Dev-only verification tooling (Playwright, TypeScript, CI) is expected; it is never published to consumers.
4. Prefer small, local changes; preserve existing visual behavior unless requested.

---

## Architecture Map (Layered)

### Module Dependency Order
```
config.js → data-normalize.js → board-pipeline.js → flapemu.js
config.js → data-logic.js → FlapUnit.js → RowGroup.js → flapemu.js
config.js → utils.js → record-transform.js → RowGroup.js
```

### 1. Public Entry (`js/index.js`, implemented in `js/flapemu.js`)
`js/index.js` is the package entry point; it exports `mountBoard`, `normalizeBoardConfig`, `validateBoardConfig`, and `BOARD_CONFIG_VERSION`. The runtime module `js/flapemu.js` exports only `mountBoard(el, config)`.
- Accepts a v3 config object `{ columns, presets, rows, ui }`, normalizes missing top-level fields, then validates the normalized config and throws one aggregated error listing every problem
- Creates DOM (header row, rows container) inside `el`
- Calculates dynamic column widths
- Instantiates `RowGroup` instances
- Runs cascade animation on initial display
- Returns `{ updateBoard(presets, rows), destroyBoard() }`
- Lifecycle: cascades carry a generation token (a newer `updateBoard`/`destroyBoard` supersedes an in-flight cascade); `destroyBoard()` disposes all flap units, is idempotent, and `updateBoard()` after destroy throws

The library owns zero chrome — no top bar, no meta, no URL parsing.

### 2. Product Shells (`main.js`)
Thin consumers of the library:
- Fetch JSON from a URL or hardcoded path
- Normalize via `normalizeBoardConfig` (exported from the public entry point)
- Call `mountBoard()` on first load, `instance.updateBoard()` on refresh (including empty row sets, which blank the board)
- Handle auto-refresh (timeout-bounded fetches, overlap protection, `ui.refreshMs` changes restart the interval), visibility, error overlays; own all page chrome

Only `?t=` is parsed by the demo shell for JSON selection. All other display parameters come from JSON `ui`.

### 3. Domain Pipeline (`js/board-pipeline.js`)
Generic (domain-neutral) data flow helpers:
- `selectDisplayRows(data, n, windowOpts, now)` — time-window selection; `windowOpts = { strategy: 'nextByTime'|'static', timeField }`. `nextByTime` stably sorts by `timeField` and never repeats a row; `static` takes leading rows as-is.
- `extractFieldWords(data, field)` — word extraction

No train/airport-specific field names hardcoded here.

### 4. Data Normalization (`js/data-normalize.js`)
Canonical schema:
- `BOARD_CONFIG_VERSION = 3`
- `normalizeBoardConfig(raw)` — v3-only passthrough; returns `{ schema_version, columns, presets, rows, ui }` (array `presets`/`ui` are treated as missing)
- `validateBoardConfig(raw)` — data-only validation; returns `{ valid, errors }` and never throws. Covers preset field types, row objects, `presetKey` references (even when `presets` is absent), `widthVar`/`cssClass`/`inlineStyle` safety, and `ui` timing/mode/window values. `mountBoard` runs it on the normalized config

### 5. Record Transforms (`js/record-transform.js`)
Schema-driven transforms used by `RowGroup`:
- `buildActualWordMap(columns, rows)` — word actuals extraction
- `getColumnTarget(column, record)` — per-column target payload mapping

### 6. Physical Spool Logic (`js/data-logic.js`, `js/FlapUnit.js`)
- Word flaps traverse physical list index-by-index (`pointer → targetPointer`), not jump.
- `animationend` drives step chaining.
- Fallback timeout is derived from `ui.flapAnimationMs` via `flapFallbackMs()`; `FLAP_ANIMATION_FALLBACK_MS` is only the minimum floor.
- Word flap target lookup uses cached mappings: exact card key (`main+alt+color+textColor`, via `physicalCardKey`) first, then first card with the same `main`. Rebuild maps whenever the list mutates.
- Physical cards are distinct when alt/colors differ (per-row `colorFields`); when the spool is full, merging evicts a stale card — never index 0, incoming cards, or the unit's current/target indices.
- `dispose()` clears fallback timers/listeners and stops queued steps; reduced-motion users get near-instant traversals (CSS `--flap-speed` collapse + no fast ratchet).

### 7. Runtime Config (`js/config.js`)
Constants and small helpers — no URL parsing, no runtime profiles:
- `makeBlankData()`, `FLAP_ANIMATION_FALLBACK_MS`, `DEFAULT_FLAP_ANIMATION_MS`, `flapFallbackMs()`, `LAYOUT_WIDTH_MULTIPLIER`, `LAYOUT_BASE_FONT_PX`, `LAYOUT_WIDTH_PADDING`, `WORD_CAPACITY_CONFIG`

### 8. Misc (`js/board-schema.js`, `js/board-pipeline.js` exports)
Tiny helpers extracted for reuse: `getNumericCharset`, `parseTimeMinutes`.

---

## Runtime Flow

1. Product shell (`main.js`) reads `?t=` to select JSON source, fetches it.
2. `normalizeBoardConfig` normalizes JSON → `{ presets, rows, columns, ui }`.
3. First call: `mountBoard(el, config)` → creates DOM, RowGroups, cascades display.
4. Subsequent calls (auto-refresh): `instance.updateBoard(presets, rows)` → updates physical lists, re-selects display window, cascades.
5. Auto-refresh runs with overlap protection and pauses when tab is hidden.

---

## CSS / Visual Constraints

1. Keep `.main-text` / `.alt-text` split at 72% / 28% (optical centering for CJK).
2. Preserve:
   * `.flap-unit::before` inset bezel shadow
   * thickness pulse (`.flap-unit.flipping::after`)
   * lighting keyframes for matt card reflection
3. Keep header/row class alignment strategy intact (`col-*` classes shared).
4. Mobile scaling uses dimension custom properties (`--char-width`, `--char-height`, `--word-height`, font sizes), never `transform: scale`, so text stays crisp.
5. Published `style.css` styles the board only — page/demo chrome (body, top bar, error overlay) lives in `demo.css`, which is not shipped in the package. The rows container is `.board-rows` (class, not id) so multiple boards can coexist on one page.

---

## Cache Constraints

* JSON (`timetable/*.json`) must remain network-only — never cache it.
* The library ships no service worker; consumers own any service worker and its cache invalidation.

## Browser Smoke Checklist

`npm test` covers config, pipeline, and lifecycle logic with a mock DOM; it does not verify real rendering or CSS animation. Before a release or any visual change, run `python3 serve.py` and check in a browser:

1. `http://localhost:8086/board.html?t=demo` — cards render, flaps animate on first load, columns line up with headers.
2. Wait for an auto-refresh (or lower `ui.refreshMs` in `timetable/demo.json`) — rows update without rebuilding the DOM and without visible flicker.
3. `board.html?t=__nonexistent__` — the error overlay shows the built-in fallback text (the config has not loaded yet). After a successful load, a failed refresh should show the configured `ui.errorMessage`.
4. `examples/host-integration.html` — Refresh / Destroy / Remount work; remount restores layout and leaves no stale styles.
5. Check one long and one short destination — the dynamic column width adapts without clipping text.

The automated equivalent is `npm run test:browser` (Playwright); the manual checklist is a supplement for visual review, not a substitute for a green CI run.

## Verification

Run locally before opening a PR; CI runs the same steps:

- `npm test` — Node logic tests (`node:test`, mock DOM)
- `npm run test:coverage` — built-in coverage report
- `npm run test:types` — TypeScript consumer smoke test against the published entry point
- `npm run test:browser` — Playwright smoke test (first run needs `npx playwright install chromium`)

## Editing Rules for Future AI Agents

1. For column or mode changes:
    1. Update the public types in `index.d.ts` and the checks in `js/data-normalize.js` (`normalizeBoardConfig` only fills top-level fields).
    2. Ensure `style.css` has compatible layout rules for the new `kind`/`fullWidth` combination.
    3. Ensure `RowGroup` and header rendering still align.
2. For capacity/layout constants, update `js/config.js` and consume them there — do not duplicate magic numbers. For timing, set the corresponding `ui` option in JSON (`flapAnimationMs`, `cascadeMs`, `refreshMs`) rather than editing runtime constants.
3. For timetable format changes:
    1. Update `js/data-normalize.js`.
    2. Validate board-config tests still pass.
4. For schedule selection/filtering behavior, update `js/board-pipeline.js`.
5. Do not rebuild board rows each update cycle; only update flap targets and physical lists.
6. The library (`js/flapemu.js`) must stay product-shell agnostic — no chrome, no URL parsing, no meta rendering.
7. Consumers own domain logic (filtering; ordering for `static`) before JSON creation. `nextByTime` sorts by `timeField` itself. All generic helpers are in `board-pipeline.js`.
8. `timetable/demo.json` is the only source of truth for demo data — there is no CSV generator. Edit it directly, keep `schema_version: 3`, and verify it with `validateBoardConfig` before committing.

---

Keep this file current when architecture contracts change. If behavior changes but this file does not, future AI edits become high-risk.
