# PROJECT ATLAS — Autonomous Robotics Recovery Challenge

You are taking over a simulated 6-axis industrial robot arm (**ATLAS-6R**) whose controller failed. Your job is to get it transporting energy modules reliably across 4 progressive tasks — no prior robotics coursework required.

---

## Start Here (5 Minutes)

1. **Fork this repo** (click **Fork** at the top right of GitHub) and clone **your fork**:
   ```bash
   git clone https://github.com/<your-username>/project-atlas.git
   cd project-atlas
   ```
   ```bash
   git checkout -b <your-name>
   ```
   *(Example: `git checkout -b aarav-sharma`. Do all your work and submit only from this branch — do **not** push to `main` and do **not** open a Pull Request to the upstream repo.)*
3. **Install & launch the 3D simulator** (requires **Node.js >= 20**, no GPU needed):
   ```bash
   npm install
   npm run diagnostic
   npm run dev
   ```
   Open `http://localhost:5173` to see the robot, Source Station A, Processing Station B, and Energy Module `EM-01`.
4. **Open your first task:** [`assessment/level-01/TASK.md`](./assessment/level-01/TASK.md).
5. **Write your controller inside `candidate/`**, test with `npm run sim -- --scenario baseline --seed 42`, then run `npm run validate -- --level 1` to save your pass result and unlock Level 2 (`assessment/level-02/TASK.md`).

---

## Quick Map — Only 4 Places You Need

| Folder / File | What It Is |
|---|---|
| **[`assessment/level-01/TASK.md`](./assessment/level-01/TASK.md)** | Your current task (Levels 2–4 unlock one by one as `TASK.md`). |
| **[`candidate/controller/`](./candidate/controller/)** | Write your controller here: **JavaScript (preferred/default)** in `missionController.js`, or **Python / C++ / Go / Rust** by editing `candidate/atlas.config.json`. |
| **[`candidate/notes/`](./candidate/notes/)** | Save your 4 short answers per level (`level-01-answers.md` .. `level-04-answers.md`) from each level's `QUESTIONNAIRE.md`. |
| **[`docs/API_AND_ROBOT.md`](./docs/API_AND_ROBOT.md)** | The **single reference file** with plain-English terms, robot limits, function API, and Python/other-language instructions. |

*(Everything you build goes inside `candidate/`. Do **not** modify `packages/` — final evaluation tests your `candidate/` code against a separate copy of `packages/`.)*

---

## Commands You Will Actually Use

| Command | What It Does |
|---|---|
| `npm run dev` | Opens the interactive 3D dashboard (`http://localhost:5173`) |
| `npm run diagnostic` | Runs a 1-move working example so you can see how tool calls work |
| `npm run sim -- --scenario baseline --seed 42` | Runs your controller in the terminal (add `--json` for JSON output) |
| `npm run benchmark -- --scenario baseline --runs 5` | Runs repeated seeded tests (supports `--save-baseline` and `--compare-baseline`) |
| `npm run validate -- --level 1` | Checks your level locally, saves pass to `assessment/results.json`, and unlocks the next `TASK.md` |

---

## Good to Know Up Front (No Hidden Rules)

- **Language freedom:** JavaScript (`missionController.js`) is preferred/default because Three.js runs on JS. If you prefer Python (zero-dependency client in `sdk/python/atlas_client.py`) or C++/Go/Rust, just point `candidate/atlas.config.json` (`mode: "command"`) at your script/binary. Node.js >= 20 is still needed to run the simulator itself.
- **Code structure:** No strict design pattern is enforced — keep your code inside `candidate/` clean, simple, and easy for you to explain. (In JS `js-module` mode, avoid Node-only `fs` imports inside `missionController.js` so it also runs in the browser dashboard.)
- **Creative escape hatch:** If you solve a level in an unconventional way that trips the light validator, you won't be stuck — run `npm run validate -- --level <N> --override --reason "<brief explanation>"` to log your approach honestly in `assessment/results.json` and unlock the next level.
- **Submitting your work:** After each level, commit `candidate/` and `assessment/results.json` and push to **your named branch** (`git push -u origin <your-name>`). Submit your fork branch URL (`https://github.com/<your-username>/project-atlas/tree/<your-name>`) when finished.

---

## Assessment Timeline (180 Minutes)

| Level | Task File | Suggested Time |
|---|---|---:|
| Level 1 — First Operation | `assessment/level-01/TASK.md` (unlocked) | 35 min |
| Level 2 — The Unexpected Obstacle | `assessment/level-02/TASK.md` (unlocks after L1) | 45 min |
| Level 3 — The Efficiency Challenge | `assessment/level-03/TASK.md` (unlocks after L2) | 45 min |
| Level 4 — The Black Box | `assessment/level-04/TASK.md` (unlocks after L3) | 40 min |
| Final Demonstration | Live walkthrough & Q&A | 15 min |

*(Other reference files: [`docs/ENGINEERING_LOG_TEMPLATE.md`](./docs/ENGINEERING_LOG_TEMPLATE.md), [`docs/REFERENCES.md`](./docs/REFERENCES.md), exported robot files in `assets/`.)*
