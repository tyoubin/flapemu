# FlapEmu: Split-flap Display Emulator

<img width="1033" height="479" alt="image" src="https://github.com/user-attachments/assets/74419b16-5e89-466a-b655-5e4f4bd75761" />

Demo: [https://tyoubin.github.io/flapemu/](https://tyoubin.github.io/flapemu/)

## Overview

FlapEmu is an emulator for split-flap displays, often seen in train stations and airports. It dynamically loads timetable data from pre-defined data and visually simulates the iconic flap animation to display schedules.

## Library Usage

```js
import { mountBoard } from 'flapemu';
import 'flapemu/style.css';

const board = document.getElementById('board');
const config = {
  columns: [
    { key: 'time', kind: 'time', sourceField: 'depart_time', cssClass: 'col-time', header: { main: '時刻', alt: 'Time' } },
    { key: 'destination', kind: 'word', cssClass: 'col-dest', presetKey: 'dests', sourceField: 'destination', header: { main: '行先', alt: 'Destination' }, widthVar: '--col-dest-width' }
  ],
  presets: {
    dests: [{ main: '東京', alt: 'TOKYO' }, { main: '大阪', alt: 'OSAKA' }]
  },
  rows: [
    { depart_time: '09:00', destination: { main: '東京', alt: 'TOKYO' } },
    { depart_time: '09:30', destination: { main: '大阪', alt: 'OSAKA' } }
  ],
  ui: { mode: 'concourse', rows: 12 }
};

const instance = mountBoard(board, config);
// instance.updateBoard(presets, rows) — refresh display
// instance.destroyBoard() — teardown
```

The board renders into the given element. The library itself owns no chrome:
no URL params, no top bar, no meta. Visual rules live in `style.css`; the demo
shell owns its own page markup, while runtime options come from JSON `ui`.

### Configuration contract

The public schema is version `3`. A config contains `columns` (an array whose
columns use `kind: "chars"`, `"time"`, or `"word"`, plus a unique `key` and
`sourceField`), optional `presets` and `rows`, and optional `ui` settings.
If present, `ui.rows` must be a positive integer (it defaults to 12);
`ui.window.strategy` is either `nextByTime` or `static`. The `nextByTime`
strategy sorts rows by `ui.window.timeField` (`HH:MM`, unparseable times
last) before selecting the first row at/after the current time, wraps
around the end of the list, and never repeats a row to fill the board —
remaining slots render blank. `static` takes the leading rows as-is.
`ui.mode` adds a `mode-<value>` class to the board element as a host
styling hook; the library ships no rules for it. Hosts can call
`validateBoardConfig(config)` before
mounting. It returns `{ valid, errors }` and does not throw for malformed
input. `normalizeBoardConfig` remains available for compatibility and fills
missing top-level fields.

`main.js` is a demo shell: it calls `normalizeBoardConfig` but deliberately does
not call `validateBoardConfig`. Hosts loading config from an untrusted source
should validate it and surface `errors` themselves before mounting.

#### Validation details

`validateBoardConfig` checks:

- **Columns:** each must be an object with a non-empty `key` (unique), a valid `kind` (`chars`, `time`, `word`), and a non-empty `sourceField`. For `chars` columns, `unitCount` must be a positive integer and `charset` a non-empty string. `cssClass`, when present, must be whitespace-separated class names, and `inlineStyle` must not contain `url(...)`, `expression(...)`, `javascript:` or markup characters, since both are applied to the DOM as-is.
- **Presets:** each preset key must be an array of objects; `main`/`alt`/`color`/`textColor`, when present, must be strings. Invalid item shapes are reported.
- **Rows:** each row must be an object.
- **Cross-field references:** `column.presetKey` must reference an existing key in `presets` (also when `presets` is absent entirely). `ui.hiddenColumns` must reference existing column keys. `column.widthVar`, when present, must be a CSS custom property name (e.g. `--col-width`).
- **UI:** `rows` must be a positive integer, `hiddenColumns` an array of strings, `window.strategy` must be `nextByTime` or `static`, `window.timeField` a non-empty string, `mode` a single whitespace-free token, `cascadeMs` a non-negative finite number, and `flapAnimationMs`/`refreshMs` positive finite numbers.

### Host integration example

[`examples/host-integration.html`](examples/host-integration.html) is a
standalone consumer example. It owns the page markup, data loading, and error
status, and imports only the public library entry point plus the stylesheet.
It does not use `main.js` or any demo-shell helpers. The example includes
interactive buttons demonstrating the full board lifecycle:
`updateBoard()` (refresh), `destroyBoard()` (teardown), and remount.

### Package usage

The package entry point exports `mountBoard`, `normalizeBoardConfig`, `validateBoardConfig`, and
`BOARD_CONFIG_VERSION`. The runtime normalizes missing top-level fields
(`columns`, `presets`, `rows`, and `ui`) before mounting. Import
`flapemu/style.css` in the host application to include the default board
styles.

## File Structure

```text
/
├── index.html             # Portal page (demo selector)
├── board.html             # Demo board page (shell-owned chrome)
├── main.js                # Demo shell (fetch, URL, auto-refresh)
├── serve.py               # Local no-cache dev server
├── style.css              # Board styles (published)
├── demo.css               # Demo-shell chrome styles (not published)
├── index.d.ts             # Public TypeScript declarations
├── package.json           # Package metadata and scripts
├── package-lock.json      # Dev-tooling lockfile
├── playwright.config.ts   # Browser test configuration
├── AGENTS.md              # Developer and agent contracts
├── Roadmap.md             # Open follow-up work
├── README.md              # User-facing documentation
├── examples/
│   └── host-integration.html # Standalone consumer page with lifecycle demos
├── js/                    # Runtime modules (zero dependencies)
│   ├── index.js           # Public entry point
│   ├── flapemu.js         # mountBoard runtime
│   ├── data-normalize.js  # Schema version, normalize + validate
│   ├── board-pipeline.js  # Generic data helpers
│   ├── board-schema.js    # Charset helpers
│   ├── config.js          # Constants and flapFallbackMs
│   ├── data-logic.js      # Physical spool logic
│   ├── FlapUnit.js        # Flap DOM and animation
│   ├── RowGroup.js        # Row management
│   ├── record-transform.js # Column target/data transforms
│   └── utils.js           # Helper functions
├── tests/
│   ├── *.test.mjs         # Node logic tests
│   └── browser/           # Playwright smoke tests
├── types/
│   └── consumer.ts        # TypeScript consumer smoke test
├── .github/workflows/ci.yml
└── timetable/             # Demo JSON data
```

## Demo Boards

The hosted demo is a product shell (`main.js`) that demonstrates how to use the library in production. It imports the public package entry point and owns fetching, URL routing, status display, and auto-refresh. Visit `index.html` to select a board.

Only one URL parameter is used by the demo shell:
- **`?t=`** — Selects the JSON file from `timetable/`. Example: `board.html?t=demo` loads `timetable/demo.json`. Only `a-z`, `A-Z`, `0-9`, `_`, `-` are accepted.

## Features

* **Realistic Flap Animation:** Smooth and authentic visual transitions for character and word changes.
* **JSON-Driven:** A single JSON file fully defines the board — columns, presets, rows, and UI settings.
* **Dynamic Data Loading:** Automatically fetches/updates schedule data with configurable refresh interval.

## Development

Using `file:///` to open the files will not work because CORS policy. Use the provided Python development server which strictly disables browser caching via HTTP headers.

* **Run Server**: `python3 serve.py`
* **Port**: `8086`
* **URL**: `http://localhost:8086/board.html?t=demo`
* **Mechanism**: Sends `Cache-Control: no-cache, no-store, must-revalidate` headers for all files.

`timetable/demo.json` is the only source of truth for demo data; there is no CSV
generator. Edit it directly, keep `schema_version: 3`, and check it with
`validateBoardConfig` (available as a JS API from `js/index.js`, or via a small
Node snippet) before committing.

Verification (all dev-only; the published package still has zero runtime
dependencies and no build step):

* `npm test` — Node logic tests
* `npm run test:coverage` — built-in coverage report
* `npm run test:types` — TypeScript consumer smoke test against `index.d.ts`
* `npm run test:browser` — Playwright smoke test (needs Python 3 for `serve.py`; first run: `npx playwright install chromium`)

Open follow-up work is tracked in [Roadmap.md](Roadmap.md).

## Deployment & Production

When deploying this project for actual use (e.g., Kiosk Mode in a station), **caching must be disabled** to ensure the timetable is always up-to-date.

1.  **Meta Tags**: The application includes `<meta>` tags to discourage caching.
2.  **Server Configuration (Recommended)**: Configure your web server (Nginx, Apache, Netlify, etc.) to send strict cache headers (e.g., `Cache-Control: no-store, no-cache, must-revalidate`).

## License
This project is licensed under the MIT License.
