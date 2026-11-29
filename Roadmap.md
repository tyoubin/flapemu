# FlapEmu Roadmap

Open work on `main`. For the shipped public API and configuration contract, see [README.md](README.md); for internal architecture contracts, see [AGENTS.md](AGENTS.md).

The library-decoupling work is complete: `mountBoard()` mounts a v3 JSON config, `main.js` and `examples/host-integration.html` act as consumer shells, and the public API (`mountBoard`, `normalizeBoardConfig`, `validateBoardConfig`, `BOARD_CONFIG_VERSION`) is typed in `index.d.ts` and covered by the Node tests.

## Next steps

- [ ] Add a browser-level integration test (e.g. headless Playwright) that validates full rendering in a real DOM.
- [ ] Add `cascadeMs` and `refreshMs` controls to the refresh button in `examples/host-integration.html`.
- [ ] Consider publishing to npm after validating real-world consumer usage.
