# AGENTS.md — Repository Guide

## Layout & Boundaries
- **Candidate workspace** (edit here):
  - `candidate/atlas.config.json` — Runner config (default: JavaScript `missionController.js`; supports external commands such as Python/C++/Go/Rust).
  - `candidate/controller/` — Mission controller implementation.
  - `candidate/strategies/`, `candidate/experiments/`, `candidate/black-box/`, `candidate/notes/`.
- **Protected core** (`packages/`):
  - Do not modify `packages/` to bypass collision detection, limits, or tolerances; final evaluation runs against a separate canonical engine.
- **Exported robot assets**: `assets/atlas-6r.{json,urdf,glb}`.

## Commands
```bash
npm run dev                                        # Three.js dashboard (:5173)
npm run diagnostic                                 # Single-move diagnostic
npm run sim -- --scenario baseline --seed 42       # Headless run (--json supported)
npm run benchmark -- --scenario baseline --runs 5  # Multi-seed benchmark
npm run validate -- --level 1                      # Local light validator & level unlock
npm run test                                       # Unit tests
```

## Docs
- `docs/ARCHITECTURE.md`
- `docs/ROBOT_SPEC.md`
- `docs/TOOLS_API.md`
- `docs/PROTOCOL.md`
