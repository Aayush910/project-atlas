# PROJECT ATLAS — Autonomous Robotics Recovery Challenge

You are taking over a simulated 6-axis industrial robot arm (**ATLAS-6R**) whose controller failed. Your job is to get it transporting energy modules reliably across **3 progressive levels (180 minutes total)** — no prior robotics coursework required.

---

## Start Here (5 Minutes)

1. **Fork this repo** (click **Fork** at the top right of GitHub) and clone **your fork**:
   ```bash
   git clone https://github.com/<your-username>/project-atlas.git
   cd project-atlas
   ```
2. **Create a branch with your own name BEFORE writing any code:**
   ```bash
   git checkout -b <your-name>
   ```
   *(Example: `git checkout -b aarav-sharma`. Do all your work and submit only from this branch — do **not** push to `main` and do **not** open a Pull Request to the upstream repo.)*
3. **Install & launch the 3D simulator** (requires **Node.js >= 20**, CPU-only, no GPU needed):
   ```bash
   npm install
   npm run diagnostic       # JS 1-move example (or `npm run diagnostic:py` for Python)
   npm run dev              # Opens 3D workcell at http://localhost:5173
   ```
4. **Open your first task:** [`assessment/level-01/TASK.md`](./assessment/level-01/TASK.md).
5. **Write your controller in Python or JavaScript inside `candidate/`**, test with `npm run sim -- --scenario baseline --seed 42`, then run `npm run validate -- --level 1` to save your pass result and unlock `assessment/level-02/TASK.md`.

---

## Python & JavaScript — Equal First-Class Support

Both **Python** and **JavaScript** (as well as C++, Go, Rust, etc.) run against the exact same deterministic simulator and Three.js 3D viewer via [`candidate/atlas.config.json`](./candidate/atlas.config.json):

- **Python (zero extra packages needed):** Set `"mode": "command"` in `candidate/atlas.config.json`, edit [`candidate/controller/mission_controller.py`](./candidate/controller/mission_controller.py), and import `AtlasClient` from [`sdk/python/atlas_client.py`](./sdk/python/atlas_client.py).
  - *Windows note:* If `python --version` does not work in your terminal, change `"python ..."` to `"py ..."` in `candidate/atlas.config.json` (and make sure Python 3 is installed).
- **JavaScript (default config):** Keep `"mode": "js-module"` in `candidate/atlas.config.json` and edit [`candidate/controller/missionController.js`](./candidate/controller/missionController.js).
- **Other languages (C++ / Go / Rust / Java):** Set `"mode": "command"` and call `POST ${ATLAS_SIM_URL}/tool` (documented in [`docs/API_AND_ROBOT.md`](./docs/API_AND_ROBOT.md)).

---

## Quick Map — Only 4 Places You Need

| Folder / File | What It Is |
|---|---|
| **[`assessment/level-01/TASK.md`](./assessment/level-01/TASK.md)** | Your current task (Levels 2–3 unlock one by one as `TASK.md`). |
| **[`candidate/controller/`](./candidate/controller/)** | Write your controller here (`mission_controller.py` for Python or `missionController.js` for JS). |
| **[`candidate/notes/`](./candidate/notes/)** | Save your 4 short answers per level (`level-01-answers.md` .. `level-03-answers.md`) from each level's `QUESTIONNAIRE.md`. |
| **[`docs/API_AND_ROBOT.md`](./docs/API_AND_ROBOT.md)** | Single reference doc with plain-English terms, robot limits, tool API, and multi-language details. |

*(Put all your work inside `candidate/`. Do **not** modify `packages/` — final evaluation runs your `candidate/` code against a separate canonical copy of `packages/`.)*

---

## Commands You Will Actually Use

| Command | What It Does |
|---|---|
| `npm run dev` | Opens the interactive 3D dashboard (`http://localhost:5173`) — works with Python, JS, and other languages |
| `npm run diagnostic` / `npm run diagnostic:py` | Runs a 1-move example in JS or Python |
| `npm run sim -- --scenario baseline --seed 42` | Runs your controller in the terminal (add `--json` for JSON output) |
| `npm run benchmark -- --scenario baseline --runs 5` | Runs repeated seeded tests (supports `--save-baseline` and `--compare-baseline`) |
| `npm run validate -- --level 1` | Checks your level locally, saves pass to `assessment/results.json`, and unlocks the next `TASK.md` |

---

## Good to Know Up Front

- **Runtime requirement:** Node.js >= 20 runs the simulator engine and 3D viewer even when your controller is written in Python or another language.
- **Code structure:** No strict design pattern is required — keep your code inside `candidate/` clean, simple, and easy to explain. (In JS `js-module` mode, avoid Node-only `fs` imports inside `missionController.js` so it also runs inside the browser dashboard.)
- **Unconventional setups:** If you build an unconventional architecture outside the standard validator hook, `--override --reason "<explanation>"` on `npm run validate` logs your reason in `assessment/results.json` for live review.
- **Submitting your work:** After each level, commit `candidate/` and `assessment/results.json` and push to **your named branch** (`git push -u origin <your-name>`). When done, submit your fork branch link (`https://github.com/<your-username>/project-atlas/tree/<your-name>`).

---

## Assessment Timeline (180 Minutes Total)

| Stage | Task File | Time |
|---|---|---:|
| Level 1 — First Operation | `assessment/level-01/TASK.md` (unlocked) | 35 min |
| Level 2 — Unexpected Obstacles & Real-World Faults | `assessment/level-02/TASK.md` (unlocks after L1) | 65 min |
| Level 3 — The Black Box & Efficiency Challenge | `assessment/level-03/TASK.md` (unlocks after L2) | 65 min |
| Final Demonstration | Live walkthrough & Q&A | 15 min |

*(Other files: [`docs/ENGINEERING_LOG_TEMPLATE.md`](./docs/ENGINEERING_LOG_TEMPLATE.md), [`docs/REFERENCES.md`](./docs/REFERENCES.md), exported robot files in `assets/`.)*
