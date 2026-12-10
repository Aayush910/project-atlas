# LEVEL 1 — First Operation

**Time allocation:** 35 minutes  
**Status:** UNLOCKED

## Mission Briefing

Following a facility controller failure, the **ATLAS-6R** six-axis industrial manipulator is powered and responsive at the low-level command layer, but its mission controller (`candidate/controller/missionController.js`) is incomplete.

Your objective is to explore the unfamiliar repository, understand the robot model, coordinate conventions, and low-level tools, and restore a reliable pick-and-place mission that transports **Energy Module `EM-01`** from **Source Station A** to **Processing Station B**.

## Provided Infrastructure

- Deterministic headless & browser simulation engine (`packages/`)
- Documented `ATLAS-6R` robot specification (`docs/ROBOT_SPEC.md`)
- Low-level tool API (`docs/TOOLS_API.md`)
- Public scenario configuration (`scenarios/public/baseline.json`)
- Executable low-level diagnostic example (`npm run diagnostic`)
- Incomplete mission controller (`candidate/controller/missionController.js`)

## Your Responsibilities

1. Explore and understand the repository architecture and coordinate system.
2. Inspect the `baseline` scenario and run the diagnostic script (`npm run diagnostic`).
3. Determine a safe, collision-free movement and grasping sequence.
4. Implement `runMission(tools, context)` in `candidate/controller/missionController.js`.
5. Verify repeatable execution from a clean simulation reset in both headless CLI (`npm run sim -- --scenario baseline --seed 42`) and the browser dashboard (`npm run dev`).

## Completion Criteria

To pass Level 1 and unlock Level 2, your controller must satisfy all of the following on a clean reset:

- [ ] The robot successfully picks up the designated energy module (`EM-01`).
- [ ] The object is placed within the documented destination tolerance (`<= 25 mm` XY, resting cleanly on Processing Station B).
- [ ] Zero collisions occur throughout the entire trajectory (including robot links, gripper, and carried object).
- [ ] Zero joint-limit, speed-limit, or unsafe-release violations occur.
- [ ] The gripper releases the object cleanly (`state === "open"`).
- [ ] The mission is reproducible across repeated runs from a clean simulation reset.

## Validation

Run:

```bash
npm run sim -- --scenario baseline --seed 42
npm run validate -- --level 1
```
