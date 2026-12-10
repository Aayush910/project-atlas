# Language-Agnostic Controller Protocol & Exportable Robot Assets

You are **not restricted to JavaScript**. You may implement your controller in **Python, JavaScript, TypeScript, C++, Go, Rust, Java**, or any language that can make HTTP `POST` requests to localhost.

## 1. Switching Languages (`candidate/atlas.config.json`)

Edit `candidate/atlas.config.json`:

- **JavaScript (default)**:
  ```json
  {
    "mode": "js-module",
    "entry": "candidate/controller/missionController.js"
  }
  ```
- **Python**:
  ```json
  {
    "mode": "command",
    "command": "python candidate/controller/mission_controller.py"
  }
  ```
- **C++ / Go / Rust / Any Compiled Binary**:
  ```json
  {
    "mode": "command",
    "command": "./candidate/controller/my_solver"
  }
  ```

When `mode` is `"command"`, `npm run sim`, `npm run benchmark`, `npm run validate`, the Three.js Dashboard (`npm run dev`), and the official evaluator ALL spawn your command with these environment variables:

- `ATLAS_SIM_URL` — Ephemeral local HTTP JSON bridge (e.g. `http://127.0.0.1:54321`)
- `ATLAS_SCENARIO` — Active scenario ID (e.g. `baseline`)
- `ATLAS_SEED` — Deterministic integer seed (e.g. `42`)

You can print debug output freely to `stdout`/`stderr` without interfering with the protocol.

## 2. HTTP JSON Tool Protocol

Send `POST ${ATLAS_SIM_URL}/tool` with header `Content-Type: application/json`:

```json
{
  "tool": "moveToPose",
  "args": [
    { "position": [0.46, -0.34, 0.24], "yaw": 0 },
    { "mode": "joint", "speedScale": 0.8 }
  ]
}
```

Response:
```json
{
  "ok": true,
  "code": "OK",
  "data": { "joints": [...], "tcpPosition": [...], "duration": 0.91 }
}
```

Every tool listed in `docs/TOOLS_API.md` is available over `/tool`.

## 3. Python Zero-Dependency Client

Use `sdk/python/atlas_client.py` (standard library only, no `pip install` needed):

```python
from atlas_client import AtlasClient
client = AtlasClient()
env = client.scan_environment()["data"]
res = client.move_to_pose({"position": [0.46, -0.34, 0.24], "yaw": 0})
```

## 4. Exportable Robot Assets (`assets/`)

If you want to visualize, inspect, or prototype with the canonical **ATLAS-6R** manipulator in external tools (Python, Blender, PyBullet, MuJoCo, C++, Unity, Godot), standard exports are included under `assets/`:

- `assets/atlas-6r.json` — Exact kinematic dimensions, joint axes, limits, speeds, capsule radii, and workspace bounds.
- `assets/atlas-6r.urdf` — Standard URDF XML matching the exact `ATLAS-6R` kinematic chain and joint limits.
- `assets/atlas-6r.glb` — Binary glTF 2.0 3D model of `ATLAS-6R` in its home configuration (`Z-up` converted cleanly to glTF `Y-up` convention with named link nodes).
