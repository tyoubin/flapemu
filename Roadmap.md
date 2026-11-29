# FlapEmu Roadmap

Open work on `main`. For the shipped public API and configuration contract, see [README.md](README.md); for internal architecture contracts, see [AGENTS.md](AGENTS.md).

The library-decoupling work is complete: `mountBoard()` mounts a v3 JSON config, `main.js` and `examples/host-integration.html` act as consumer shells, and the public API (`mountBoard`, `normalizeBoardConfig`, `validateBoardConfig`, `BOARD_CONFIG_VERSION`) is typed in `index.d.ts` and covered by Node, type, and browser tests.

## Verification in place

Node logic tests, coverage, a TypeScript consumer smoke check, Playwright browser
smoke tests, and CI are wired up — see [AGENTS.md](AGENTS.md#verification).

## Next steps

- [ ] Add `cascadeMs` and `refreshMs` controls to the refresh button in `examples/host-integration.html`.
- [ ] Consider publishing to npm once CI is green and real-world consumer usage is validated.
