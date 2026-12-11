/**
 * PROJECT ATLAS — Candidate Mission Controller (INCOMPLETE STARTER)
 *
 * Your mission starts here — open `assessment/level-01/TASK.md` first.
 * Implement `runMission(tools, context)` using the low-level tools documented
 * in `docs/API_AND_ROBOT.md` (e.g., scanEnvironment, getObjectPose, solveIK,
 * checkCollision, moveToPose, moveJoints, closeGripper, openGripper, inspectGripper).
 *
 * Rules:
 *   - Keep your controller pure and deterministic (it runs in both browser and headless CLI,
 *     and is executed against a canonical simulation engine during official evaluation).
 *   - Do NOT rely on Node-only `fs` modules inside `runMission` if you want it to run in
 *     both the browser dashboard and the headless CLI.
 *   - Do NOT modify files inside `packages/` to bypass physical constraints or scoring.
 *
 * @param {ReturnType<import('../../packages/robot-tools/index.js').createRobotTools>} tools
 * @param {{ scenarioId?: string, seed?: number }} [context]
 */
export async function runMission(tools, context = {}) {
  const env = tools.scanEnvironment().data;
  const state = tools.getRobotState().data;

  // TODO (Level 1):
  // 1. Inspect `env.objects`, `env.destination`, `env.platforms`, and `env.obstacles`.
  // 2. Plan and execute a dynamic, collision-free pick-and-place movement sequence.
  // 3. Verify grasp/release with `inspectGripper()` (retry on `GRIPPER_SLIP_FAULT`) and `getMissionStatus()`.

  return {
    controller: 'starter-incomplete',
    notes: 'Mission controller is not yet implemented. Edit candidate/controller/missionController.js.',
    scenarioId: env.scenarioId,
    seed: context.seed ?? env.seed,
    initialTcp: state.endEffectorPose.position,
    missionStatus: tools.getMissionStatus().data,
  };
}

export default runMission;
