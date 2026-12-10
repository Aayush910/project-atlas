# Low-Level Robot Tools API Reference

Every tool created by `createRobotTools(engine)` returns a predictable response object:

```js
// Success
{ ok: true, code: 'OK', data: ... }

// Failure
{ ok: false, code: '<ERROR_CODE>', message: 'Actionable explanation', details?: { ... } }
```

## Sensing & Inspection

| Method | Parameters | Returns (`data`) |
|---|---|---|
| `getRobotSpec()` | — | Immutable `ROBOT_MODEL` specification |
| `getRobotState()` | — | `{ scenarioId, seed, simTime, joints, endEffectorPose, gripper, colliding, minClearance, metrics, missionStatus }` |
| `getJointPositions()` | — | `[q1, q2, q3, q4, q5, q6]` (radians) |
| `getEndEffectorPose()` | — | `{ position: [x,y,z], orientation: { rotationMatrix, quaternion, euler }, approachVector }` |
| `scanEnvironment()` | — | `{ scenarioId, workspace, platforms, obstacles, objects, destination, sensorModel }` |
| `getObjectPose(objectId)` | `string` | `{ id, position, yaw, size, held, uncertainty: { enabled, maxPositionError, maxYawError } }` |
| `inspectGripper()` | — | `{ state, jawWidth, holdingObjectId, holdingObjectSize, graspQuality, contactDetected, graspAttempts }` |
| `getMissionStatus()` | — | `{ success, reason, criteria, placementError, metrics }` |
| `getExecutionLogs()` | — | Array of `{ seq, simTime, command, ok, code, message, details? }` |

## Kinematics & Collision Checking

| Method | Parameters | Notes |
|---|---|---|
| `createTopDownPose(position, yaw = 0)` | `[x,y,z]`, `rad` | Builds a standard downward-pointing grasp pose (`TCP +Z = [0,0,-1]`) rotated by `yaw` around world `+Z`. |
| `computeFK(jointPositions)` | `number[6]` | Returns `{ tcp, frames, points: { base, shoulder, elbow, wrist, flange, tcp } }`. |
| `solveIK(targetPose, options?)` | `targetPose`, `{ seedJoints? }` | Analytical 6-DOF IK returning nearest valid branch `joints` plus `allSolutions` sorted by weighted distance from `seedJoints` (defaults to current joints). `targetPose` accepts `{ position: [x,y,z], yaw? }` or full `{ position, orientation: { rotationMatrix \| quaternion \| euler } }`. |
| `checkCollision(config, options?)` | `number[6]` OR `{ fromJoints, toJoints }`, `{ safetyMargin?, ignoreHeldObject? }` | Checks static configuration or swept joint trajectory including all links, gripper, and currently held object. Returns `{ colliding, contacts, minClearance, firstCollision? }`. |

## Motion, Gripper & Control

| Method | Parameters | Notes |
|---|---|---|
| `moveJoints(jointPositions, options?)` | `number[6]`, `{ speedScale? }` | Validates joint & speed limits, runs swept collision check, executes motion atomically or halts safely on collision. |
| `moveToPose(targetPose, options?)` | `targetPose`, `{ speedScale?, mode?: 'joint' \| 'linear' }` | Solves IK and moves in joint space (`'joint'`) or Cartesian straight line (`'linear'`). |
| `closeGripper()` | — | Closes jaws (`0.35 s`); grasps object if inside capture envelope and aligned top-down. |
| `openGripper()` | — | Opens jaws (`0.35 s`); releases object onto surface below (fails with `UNSAFE_DROP_HEIGHT` if `> 45 mm` above support). |
| `resetSimulation(options?)` | `{ seed?, scenario? }` | Deterministic reset of state, clock, RNG, and logs. |
| `runScenario(scenarioId, seed?)` | `string \| object`, `number` | Loads and resets a scenario deterministically. |
| `setPlannedPath(waypoints)` | `Array<[x,y,z]>` | Optional: displays dashed planned path in the 3D dashboard. |

## Structured Error Codes

- `UNREACHABLE_POSE` — Target wrist center lies outside `[|L2-L3|, L2+L3]` reach.
- `JOINT_LIMIT_VIOLATION` — Joint target or all IK branches violate `[min, max]`.
- `SPEED_LIMIT_EXCEEDED` — `speedScale` outside `[0.05, 1.0]`.
- `COLLISION_DETECTED` — Swept trajectory intersects an obstacle, platform, floor, workspace wall, or robot link (`details.contacts` names exact link, obstacle, and contact point).
- `OBJECT_NOT_IN_RANGE` — Gripper closed without an object inside the `32 mm XY / 28 mm Z` capture envelope.
- `GRASP_ALIGNMENT_ERROR` — TCP approach vector deviated too far from top-down.
- `GRIPPER_SLIP_FAULT` — Transient slip fault during grasp; inspect gripper, open jaws, and retry.
- `GRIPPER_OCCUPIED` — Attempted `closeGripper()` while already holding an object.
- `UNSAFE_DROP_HEIGHT` — Released held object more than `45 mm` above supporting surface.
- `OBJECT_NOT_FOUND` / `SCENARIO_NOT_FOUND` / `INVALID_INPUT` — Invalid arguments.
