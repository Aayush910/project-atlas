# PROJECT ATLAS — Autonomous Robotics Recovery Challenge

An automated research facility relies on **ATLAS-6R**, a fixed-base six-axis industrial manipulator, to transport energy modules between storage and processing stations. Following a controller failure and workspace modifications, you are responsible for restoring operations, adapting to obstacles, improving efficiency, and leaving behind durable engineering context for future shifts.

---

## First 5 Minutes — Initial Walkthrough

Follow these steps in order to orient yourself before writing any code:

1. **Create your own named Git branch first (REQUIRED before starting):**
   ```bash
   git checkout -b <your-name>
   ```
   *(For example: `git checkout -b aarav-sharma`.)* Do **all** your work on this branch and submit **only from this branch** — do not work on or push directly to `main`.
2. **Install dependencies** (requires **Node.js >= 20**, CPU-only, no GPU needed):
   ```bash
   npm install
   ```
3. **Verify the simulator works** by running the built-in 1-move diagnostic:
   ```bash
   npm run diagnostic
   ```
4. **Open the 3D workcell dashboard** to see the robot, platforms, and world axes:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser. Click **Run Controller** — notice the starter controller is intentionally incomplete and does not move the robot yet.
5. **Read your Level 1 task** in [`assessment/level-01/README.md`](./assessment/level-01/README.md).
6. **Explore how the simulator and tools work** by reading `docs/ARCHITECTURE.md`, `docs/ROBOT_SPEC.md`, `docs/TOOLS_API.md`, and `candidate/experiments/diagnostic_demo.js`.
7. **Build your solution inside `candidate/`**, test it with `npm run sim -- --scenario baseline --seed 42` (or in the dashboard), and when ready run:
   ```bash
   npm run validate -- --level 1
   ```
   When Level 1 passes, the validator records your pass in `assessment/results.json` and automatically unlocks `assessment/level-02/`.
8. **Complete the short questionnaire** (`assessment/level-01/QUESTIONNAIRE.md` → save answers to `candidate/notes/level-01-answers.md`), then **commit and push to your named branch** (`git push -u origin <your-name>`) before starting Level 2. Repeat this loop for Levels 2, 3, and 4, and submit your final work from that same branch only.

---

## Where Your Code & Answers Go

Everything you create or modify belongs inside **`candidate/`** (plus the auto-generated `assessment/results.json`).

| Path | What Goes Here |
|---|---|
| `candidate/atlas.config.json` | Tells the simulator, dashboard, and validators **how to run your controller** (JavaScript default, or Python / C++ / Go / Rust / any executable). |
| `candidate/controller/` | Your mission controller code: <br>• **JavaScript (preferred / default):** `candidate/controller/missionController.js` <br>• **Python:** `candidate/controller/mission_controller.py` <br>• **C++ / Rust / Go / Java / other:** place source + build/executable here (e.g., `candidate/controller/main.cpp` and compiled binary) and point `candidate/atlas.config.json` at it. |
| `candidate/strategies/` | Optional helper modules (path planning, heuristics, math, optimization utilities). |
| `candidate/experiments/` | Your custom scenario JSON files (Level 2), experiment scripts, saved benchmark baseline (`baseline_metrics.json`), and `OPTIMIZATION_NOTES.md` (Level 3). |
| `candidate/black-box/` | Your Level 4 persistent context / shift-handover implementation and stored data (JSON, Markdown, SQLite, CLI, JS, Python, or dashboard extension). |
| `candidate/notes/` | Your brief per-level questionnaire answers: `level-01-answers.md`, `level-02-answers.md`, `level-03-answers.md`, `level-04-answers.md`. Add `SETUP.md` here if a non-JS language needs build/install steps. |
| `assessment/results.json` | Automatically created/updated by `npm run validate`. Commit this file when you push each level. |

### What NOT to Modify
- **`packages/`** (`robot-model`, `kinematics`, `collision-engine`, `simulation-engine`, `robot-tools`) — This is the protected simulation core. Final evaluation runs your `candidate/` code against a separate canonical copy of `packages/`, so editing `packages/` to bypass collisions, speed caps, or tolerances will not count.
- **`assessment/level-0X/sealed.atlas.enc`** — Managed by `npm run validate`.

---

## Choosing a Language & How Code Should Be Structured

### Preferred Language vs. Other Languages
- **JavaScript (preferred / default):** The simulator and Three.js dashboard are built in JavaScript (ESM). Out of the box, `candidate/atlas.config.json` runs `candidate/controller/missionController.js` directly with zero extra setup.
- **Python, C++, Go, Rust, or any other language:** Fully supported. Edit `candidate/atlas.config.json`:
  ```json
  {
    "mode": "command",
    "command": "python candidate/controller/mission_controller.py",
    "timeoutMs": 15000
  }
  ```
  - A zero-dependency Python client (`sdk/python/atlas_client.py`) and starter stub (`candidate/controller/mission_controller.py`) are included.
  - Any other language talks to the simulator over a simple local HTTP JSON endpoint (`POST ${ATLAS_SIM_URL}/tool`) documented in [`docs/PROTOCOL.md`](./docs/PROTOCOL.md).
  - Standard robot exports (`assets/atlas-6r.json`, `assets/atlas-6r.urdf`, `assets/atlas-6r.glb`) are also included if you want to inspect or prototype with external tools.

### How Structured Should Your Code Be?
- **No rigid internal architecture is required.** Organize your code inside `candidate/` however makes the most sense for your solution — a single clean file or modular helpers under `candidate/strategies/`.
- Simplicity, readability, and clear reasoning are valued over heavy abstractions or boilerplate.
- The only structural contract is that `candidate/atlas.config.json` accurately invokes your working controller (and for Level 4, your persistent context lives under `candidate/black-box/`).

---

## Explicit System Assumptions & Operating Rules

So there are no hidden surprises, here are all assumptions the platform makes:

1. **Node.js >= 20 is always required** to run the simulator engine, 3D dashboard, and CLI tools — even if your controller is written in Python, C++, or another language.
2. **Coordinate frame & units:** Every simulation input and output uses **meters (`m`)**, **radians (`rad`)**, **seconds (`s`)**, in a right-handed **Z-up** world frame with the robot base fixed at `(0, 0, 0)` on the worktable surface `z = 0`.
3. **Browser + CLI compatibility for JS (`mode: "js-module"`):** In `js-module` mode, `candidate/controller/missionController.js` is imported by both Node.js and the browser dashboard, so it must not use Node-only APIs (`fs`, `child_process`, etc.). If you write a Node script that needs filesystem access, switch `candidate/atlas.config.json` to `"mode": "command"` with `"command": "node candidate/controller/your_script.js"` and call `ATLAS_SIM_URL`.
4. **External command contract (`mode: "command"`):** Your command is executed with the **repository root as the working directory**, receives `ATLAS_SIM_URL`, `ATLAS_SCENARIO`, and `ATLAS_SEED` as environment variables, must exit with code `0` within `timeoutMs` (default `15000 ms` per run), and may print freely to `stdout`/`stderr`. If your language needs extra packages or compilation, prefer standard library or document the build step in `candidate/notes/SETUP.md`.
5. **Clean deterministic resets:** Every `sim`, `benchmark`, and `validate` run resets the robot to its documented home pose and deterministic seed. Do not rely on in-memory state surviving across separate runs (Level 4 explicitly introduces persistent storage across restarts).
6. **Local light validator vs. final review:**
   - `npm run validate -- --level <N>` runs offline checks on public scenarios, saves your pass record to `assessment/results.json`, and unlocks the next level.
   - If you solve a level with an unconventional setup that does not fit the light validator hook, you will not be blocked — run `npm run validate -- --level <N> --override --reason "<brief explanation>"` to record your approach transparently and unlock the next level.
   - After you push your GitHub repository, interviewers run a separate private heavy evaluator (canonical physics + unseen scenarios) and review your code, `assessment/results.json`, and `candidate/notes/` answers with you in the 15-minute demonstration.
7. **Git branch & submission workflow:** Before writing any code, create a branch with your own name (`git checkout -b <your-name>`). Commit and push after completing each level (`candidate/` and `assessment/results.json`) to **your own branch only** (`git push -u origin <your-name>`), and submit from that branch when done. Never push directly to `main`. `node_modules/`, `dist/`, and temporary `logs/*.json` are already gitignored.

---

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start interactive Three.js dashboard (`http://localhost:5173`) — works with JS and external languages |
| `npm run diagnostic` | Run single-move low-level tool diagnostic |
| `npm run sim -- --scenario baseline --seed 42 [--json]` | Run your controller headlessly and save execution log to `logs/` |
| `npm run benchmark -- --scenario baseline --runs 5 [--save-baseline] [--compare-baseline]` | Run deterministic seeded benchmarks |
| `npm run validate -- --level 1` | Run local light validator → saves pass to `assessment/results.json` and unlocks Level `N+1` |
| `npm run test` | Run core simulation & kinematics unit tests |

---

## Assessment Progression (180 Minutes Total)

| Stage | Title | Allocation | Status at Start |
|---|---|---:|---|
| Level 1 | First Operation | 35 min | Unlocked (`assessment/level-01/README.md`) |
| Level 2 | The Unexpected Obstacle | 45 min | Unlocks locally after Level 1 |
| Level 3 | The Efficiency Challenge | 45 min | Unlocks locally after Level 2 |
| Level 4 | The Black Box | 40 min | Unlocks locally after Level 3 |
| Demo | Final Engineering Demonstration | 15 min | Live walkthrough & Q&A |

---

## Reference Documentation

- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Repository layout and boundaries
- [`docs/ROBOT_SPEC.md`](./docs/ROBOT_SPEC.md) — ATLAS-6R dimensions, joint limits, speeds, and coordinate frame
- [`docs/TOOLS_API.md`](./docs/TOOLS_API.md) — Low-level tool contracts and structured error codes
- [`docs/PROTOCOL.md`](./docs/PROTOCOL.md) — Local HTTP JSON protocol for Python/C++/Go/Rust & exported assets
- [`docs/ENGINEERING_LOG_TEMPLATE.md`](./docs/ENGINEERING_LOG_TEMPLATE.md) — Optional experiment log template
- [`docs/REFERENCES.md`](./docs/REFERENCES.md) — Open-source dependencies and licensing
