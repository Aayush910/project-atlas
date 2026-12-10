# AGENTS.md — Quick Repo Map

- **Active Task**: `assessment/level-0X/TASK.md` (start at `assessment/level-01/TASK.md`)
- **Single API & Robot Reference**: `docs/API_AND_ROBOT.md`
- **Candidate Code (edit here)**:
  - `candidate/atlas.config.json` — Default JavaScript (`missionController.js`); supports Python/C++/Go/Rust via `"mode": "command"`.
  - `candidate/controller/`, `candidate/strategies/`, `candidate/experiments/`, `candidate/black-box/`, `candidate/notes/`.
- **Protected Core**: Do not edit `packages/` (final grading runs against a separate canonical copy).
- **Commands**:
  - `npm run dev` (3D viewer on `:5173`)
  - `npm run diagnostic`
  - `npm run sim -- --scenario baseline --seed 42 [--json]`
  - `npm run benchmark -- --scenario baseline --runs 5`
  - `npm run validate -- --level 1` (saves pass to `assessment/results.json` & unlocks next `TASK.md`)
  - `npm run test`
