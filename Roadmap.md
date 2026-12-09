# FlapEmu Roadmap

Open work on `main`. For the shipped public API and configuration contract, see [README.md](README.md); for internal architecture contracts, see [AGENTS.md](AGENTS.md).

The library-decoupling work is complete: `mountBoard()` mounts a v3 JSON config, `main.js` and `examples/host-integration.html` act as consumer shells, and the public API (`mountBoard`, `normalizeBoardConfig`, `validateBoardConfig`, `BOARD_CONFIG_VERSION`) is typed in `index.d.ts` and covered by Node, type, and browser tests.

## Verification in place

Node logic tests, coverage, a TypeScript consumer smoke check, Playwright browser
smoke tests, and CI are wired up — see [AGENTS.md](AGENTS.md#verification).

## Next steps

- [ ] Add `cascadeMs` and `refreshMs` controls to the refresh button in `examples/host-integration.html`.

## Direction (from the Dec 2026 code review)

The core flap engine is now stable (mount-time config validation, cascade
cancellation/dispose lifecycle, per-row `colorFields` identity, reduced-motion
support). The next investment should shift from fixing the core to publishing
it, showing what it can do, and closing the remaining API gap.

### Short term — publish

- [ ] Publish to npm (CI is green; this was the gating condition):
  - [ ] `npm pack --dry-run` review of the `files` list; confirm packaged
        `examples/` relative imports still resolve from the installed package.
  - [ ] CI tarball smoke test: install the packed tarball into a temp project
        and verify runtime import + type check.
  - [ ] Add `CHANGELOG.md` and a short 0.x versioning policy (breaking changes
        allowed pre-1.0, announced in the changelog).
  - [ ] README: document the interim GitHub/jsDelivr import path until the
        package is live, and note that hosts need `style-src 'unsafe-inline'`
        for CSP because the library sets inline styles and CSS variables.
- [ ] Add a Node version matrix (18/20/22) to CI to back the `engines` field.

### Mid term — show and extend

- [ ] Add a playground example (`examples/playground.html`): editable JSON,
      live `validateBoardConfig` errors, mount/remount preview. Doubles as
      documentation for the validator contract.
- [ ] Add non-timetable examples proving the library is domain-neutral:
      a locally generated clock using `time`/`chars` columns, and a dual-board
      page (multiple mounts now coexist via the `.board-rows` class).
- [ ] Add a `reconfigure(config)` instance API: column/`ui` changes currently
      require destroy + remount. Unchanged structure should delegate to the
      `updateBoard` hot path; only structural changes rebuild rows. The demo
      shell can then apply server-side column changes without a page reload.
- [ ] Demo shell: show a "last updated" timestamp so kiosk viewers can tell a
      live board from a stale one.
- [ ] Optional demo-shell-only flap sound (WebAudio-synthesized, off by
      default). Keep it out of the library core to preserve zero assets.

### Longer term / optional

- [ ] Theme tokenization: replace remaining hardcoded colors (row-group
      gradient, card edge) with CSS variables so hosts can ship light or
      high-contrast themes without forking `style.css`.
- [ ] More accurate dynamic column widths: measure with Canvas `measureText`
      using the computed font, and use grapheme-cluster segmentation
      (`Intl.Segmenter`) in `calculateVisualLength` for emoji/combining marks.
- [ ] Visual regression screenshots in Playwright, using reduced-motion
      emulation to make flap settling deterministic (generate snapshots in
      the Linux CI container, not locally).
- [ ] Validate `timetable/*.json` in CI (small Node check) so data edits fail
      fast; consider a formatting-only PR separately if style unification is
      wanted — never mixed with behavior changes.
- [ ] Screen-reader text alternative (explicitly deferred): mark the four
      decorative flap layers `aria-hidden` and expose one visually hidden
      text summary per row, updated when a cascade settles.

### Explicit non-goals

- No framework rewrite, build step, or state-management dependency — the
  zero-dependency, build-free runtime is the project's identity.
- No list virtualization: a split-flap board renders all rows by design.
- No plugin system yet: adding a column `kind` in `RowGroup` + the validator
  is cheap enough until a second host scenario demands abstraction.
