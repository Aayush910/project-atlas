# LEVEL 1 — First Operation

**Time budget:** 35 minutes  
**Objective:** Write a mission controller that commands the **ATLAS-6R** robot arm to pick up Energy Module **`EM-01`** from **Source Station A** and place it cleanly on **Processing Station B**.

---

## Problem Statement

The facility's robot arm is powered on and responds to low-level commands, but its mission controller is currently an empty starter stub. Using the provided sensing, motion, and gripper APIs, implement a repeatable pick-and-place mission that reads the object and destination poses dynamically from the environment (do not hardcode coordinates — hidden evaluation tests shifted stations).

## Key Terms (Plain English)

- **World coordinates `[x, y, z]` (meters):** Origin `[0, 0, 0]` is the robot's base on the table (`z = 0`). `X` = forward, `Y` = left (`+`) / right (`-`), `Z` = height above the table.
- **Gripper tip (`TCP`):** The 3D point right between the gripper fingers. Home start position is `[0.38, 0, 0.60]` pointing straight down.
- **Horizontal rotation (`yaw`, radians):** Twisting the gripper left/right around the vertical Z axis so the jaws line up with a rotated box (`0` = default, `π/2 ≈ 1.57` = 90°).
- **Safe release height:** The gripper must lower the object to within **45 mm** of the platform surface before calling `openGripper()`, or the simulator flags `UNSAFE_DROP_HEIGHT`.

## Where to Write Code (JavaScript or Python — Equal Support)

- **Python:** Set `"mode": "command"` in [`candidate/atlas.config.json`](../../candidate/atlas.config.json) (use `"python ..."` or `"py ..."` on Windows) and edit [`candidate/controller/mission_controller.py`](../../candidate/controller/mission_controller.py) using [`sdk/python/atlas_client.py`](../../sdk/python/atlas_client.py).
- **JavaScript:** Keep default `"mode": "js-module"` in `candidate/atlas.config.json` and edit [`candidate/controller/missionController.js`](../../candidate/controller/missionController.js).
- **Other languages (C++/Go/Rust):** Point `candidate/atlas.config.json` (`mode: "command"`) at your script/binary and call `POST ${ATLAS_SIM_URL}/tool` (see [`docs/API_AND_ROBOT.md`](../../docs/API_AND_ROBOT.md)).

## Key APIs You Will Need

Every tool returns `{ ok, code, data, message }` (full list in [`docs/API_AND_ROBOT.md`](../../docs/API_AND_ROBOT.md)):
- `scanEnvironment()` → returns `objects[]` (`id`, `position`, `yaw`, `size`) and `destination` (`targetObjectId`, `position`, `tolerance`, `surfaceZ`).
- `moveToPose({ position: [x, y, z], yaw }, { mode: 'joint' | 'linear', speedScale })` → moves the gripper tip safely (default `speedScale = 0.7`, max `1.0`).
- `closeGripper()` / `openGripper()` / `inspectGripper()` → grasp, release, and check whether `holdingObjectId` is held.
- `getMissionStatus()` → shows every pass/fail criterion and placement error.

## Constraints & Passing Criteria

1. `EM-01` is grasped inside the capture zone (**<= 32 mm XY**, **<= 28 mm Z** from module center, gripper pointing straight down).
2. `EM-01` is released cleanly (`openGripper()`) within **25 mm XY** of Processing Station B's center and within **45 mm** of the platform surface.
3. **Zero collisions** and **zero limit violations** (joint limits, workspace bounds, `speedScale <= 1.0`).
4. Repeatable: running from a clean reset produces the exact same passing result.
5. Do **not** modify `packages/`.

## How to Run & Validate

```bash
npm run diagnostic                                 # See a 1-move JS example (or: npm run diagnostic:py)
npm run dev                                        # Open 3D viewer at http://localhost:5173
npm run sim -- --scenario baseline --seed 42       # Run your controller in the terminal
npm run validate -- --level 1                      # Pass -> saves assessment/results.json & unlocks Level 2
```

## Finish Level 1
1. Pass `npm run validate -- --level 1`.
2. Write short answers to [`QUESTIONNAIRE.md`](./QUESTIONNAIRE.md) in `candidate/notes/level-01-answers.md`.
3. Commit and push to your named branch (`git push -u origin <your-name>`), then open `assessment/level-02/TASK.md`.
