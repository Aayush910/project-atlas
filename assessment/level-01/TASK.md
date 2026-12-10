# LEVEL 1 — First Operation

**Suggested time:** 35 minutes  
**Your goal:** Make the robot pick up Energy Module **`EM-01`** from **Source Station A** and place it cleanly on **Processing Station B**.

---

## Where to Work
- **JavaScript (default):** Edit [`candidate/controller/missionController.js`](../../candidate/controller/missionController.js).
- **Python or another language:** Edit `candidate/atlas.config.json` (set `"mode": "command"`) and write your code in `candidate/controller/`. See [`docs/API_AND_ROBOT.md`](../../docs/API_AND_ROBOT.md).

## What to Do
1. Run `npm run diagnostic` to see a working example of how to call the robot tools.
2. Run `npm run dev` and open `http://localhost:5173` to see the 3D scene (Source Station A, Processing Station B, and the blue module `EM-01`).
3. Implement your pick-and-place sequence in your controller using the functions in [`docs/API_AND_ROBOT.md`](../../docs/API_AND_ROBOT.md).
4. Test it in the terminal or dashboard:
   ```bash
   npm run sim -- --scenario baseline --seed 42
   ```

## Passing Criteria
Your mission passes when all of these are true from a clean reset:
- `EM-01` is picked up by the gripper.
- `EM-01` is released (`openGripper()`) within **25 mm** of the center of Processing Station B without dropping it from high up (must be within **45 mm** of the surface before releasing).
- **Zero collisions** and **zero limit violations** (speed, joint angles, workspace bounds).
- Running it again from a clean reset produces the same passing result.

## When Done — Unlock Level 2
1. Run the local validator (this saves your pass result and unlocks `assessment/level-02/TASK.md`):
   ```bash
   npm run validate -- --level 1
   ```
2. Answer the 4 short questions in [`QUESTIONNAIRE.md`](./QUESTIONNAIRE.md) and save them to `candidate/notes/level-01-answers.md`.
3. Commit and push to your named branch (`git push -u origin <your-name>`).
