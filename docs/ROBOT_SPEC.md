# ATLAS-6R Robot & Workcell Specification

## World Coordinate Frame
- Right-handed Cartesian coordinate system, **Z-up**.
- Units: **meters (`m`)**, **radians (`rad`)**, **seconds (`s`)**.
- Origin `(0, 0, 0)`: Center of robot base pedestal on the worktable surface (`z = 0`).
  - `+X`: Forward toward the worktable front
  - `+Y`: Left (Source Station A starts on `-Y`, Processing Station B on `+Y`)
  - `+Z`: Vertically upward

## Kinematic Dimensions
| Parameter | Symbol | Value | Description |
|---|---|---:|---|
| Base pedestal height | `d1` | `0.32 m` | Table `z = 0` to Shoulder (`J2`) axis |
| Upper arm length | `L2` | `0.42 m` | Shoulder (`J2`) to Elbow (`J3`) |
| Forearm length | `L3` | `0.38 m` | Elbow (`J3`) to Spherical Wrist Center (`J4/J5/J6`) |
| Gripper TCP offset | `dTool` | `0.14 m` | Wrist center to Tool Center Point (TCP) |
| Max wrist reach | `L2 + L3` | `0.80 m` | Maximum Euclidean distance from `(0, 0, d1)` to wrist center |

### Home Configuration
- `homeJoints = [0, 0, 0, 0, Math.PI / 2, 0]`
- Shoulder `(0, 0, 0.32)`, Elbow `(0, 0, 0.74)`, Wrist Center `(0.38, 0, 0.74)`, TCP `(0.38, 0, 0.60)`.
- At home, `TCP +Z = [0, 0, -1]` (pointing vertically downward), 90° clear of wrist singularity (`J5 = 0`).

## Joint Limits & Dynamic Constraints

| Joint | Name | Axis | Min (rad / deg) | Max (rad / deg) | Max Vel (rad/s) | Max Accel (rad/s²) |
|---|---|---|---:|---:|---:|---:|
| J1 | `J1_base_yaw` | Z | `-2.967 (-170°)` | `+2.967 (+170°)` | `2.2` | `5.5` |
| J2 | `J2_shoulder_pitch` | Y | `-1.745 (-100°)` | `+2.094 (+120°)` | `2.0` | `5.0` |
| J3 | `J3_elbow_pitch` | Y | `-2.269 (-130°)` | `+2.094 (+120°)` | `2.4` | `6.0` |
| J4 | `J4_forearm_roll` | X | `-3.142 (-180°)` | `+3.142 (+180°)` | `3.2` | `8.0` |
| J5 | `J5_wrist_pitch` | Y | `-2.094 (-120°)` | `+2.094 (+120°)` | `3.2` | `8.0` |
| J6 | `J6_flange_roll` | X | `-3.142 (-180°)` | `+3.142 (+180°)` | `4.0` | `10.0` |

## Motion Timing Model
- `speedScale` must be in `[0.05, 1.0]` (default `0.7`). Exceeding `1.0` fails with `SPEED_LIMIT_EXCEEDED`.
- Joint-space moves execute a synchronized trapezoidal/triangular velocity profile governed by the slowest bottleneck joint, plus `0.15 s` command dispatch/settle overhead per move command.
- Gripper actuation (`closeGripper` / `openGripper`) takes `0.35 s`.

## Gripper & Grasp Envelope
- `openWidth`: `0.11 m` | `closedWidth`: `0.02 m`
- Grasp capture envelope around object center:
  - Horizontal `dXY <= 0.032 m` (`32 mm`)
  - Vertical `|dZ| <= 0.028 m` (`28 mm`)
  - Top-down orientation alignment: `dot(TCP_+Z, [0, 0, -1]) >= 0.94` (within ~20° of vertical downward)
- Maximum safe release height above supporting surface: `0.045 m` (`45 mm`). Releasing higher triggers `UNSAFE_DROP_HEIGHT`.

## Collision Model
Collision checks evaluate ALL of the following along densely swept motion segments (`<= 0.015 rad` joint step and `<= 0.010 m` TCP step):
- Robot link capsules: `base_pedestal` (`r=85mm`), `upper_arm` (`r=46mm`), `forearm` (`r=38mm`), `wrist_housing` (`r=32mm`), `gripper_body` (`r=32mm`)
- Carried Energy Module OBB (exact dimensions `[0.07, 0.07, 0.08] m` rigidly attached to TCP)
- All box/cylinder obstacles, platform pedestals, worktable floor (`z = 0`), workspace bounds (`X ∈ [-0.75, 0.85]`, `Y ∈ [-0.80, 0.80]`, `Z ∈ [0.0, 1.15]`), and non-adjacent self-collision.
