# Repository Architecture Map

PROJECT ATLAS separates **renderer-independent deterministic simulation** (`packages/`), **candidate solution code** (`candidate/`), **headless CLI tools** (`cli/`), and **Three.js visualization** (`apps/dashboard/`).

```text
project-atlas/
├── packages/                        # Protected deterministic simulation core (pure ESM, browser + Node)
│   ├── robot-model/index.js         # ATLAS-6R dimensions, joint limits, speeds, gripper & workspace specs
│   ├── kinematics/index.js          # Exact FK + analytical 6-DOF spherical-wrist IK (up to 8 branches)
│   ├── collision-engine/index.js    # Capsule/OBB/cylinder/floor/self-collision + swept-path checker
│   ├── simulation-engine/index.js   # Deterministic clock, seeded PRNG, grasp/drop physics, metrics, logs
│   └── robot-tools/index.js         # Low-level tool wrapper with structured { ok, code, data, message }
├── candidate/                       # Candidate-editable workspace
│   ├── controller/missionController.js  # Primary mission controller entry point
│   ├── strategies/                  # Reusable planning / routing / optimization helpers
│   ├── experiments/                 # diagnostic_demo.js, custom scenarios, baseline_metrics.json, notes
│   └── black-box/                   # Level 4 persistent context store (store.js + persisted data)
├── apps/
│   └── dashboard/                   # Three.js workcell visualizer + telemetry + performance + L4 panel
├── scenarios/
│   └── public/                      # Public scenario JSONs (Level 2/3 scenarios release on unlock)
├── assessment/
│   ├── level-01/README.md           # Unlocked Level 1 brief
│   ├── level-02..04/sealed.atlas.enc # AES-256-GCM sealed levels unlocked by private evaluator
│   ├── public-key.pem               # Ed25519 public key verifying evaluator unlock receipts
│   └── progress.js                  # Cryptographic unlock verification & unsealing logic
├── cli/
│   ├── sim.js                       # Single-run headless simulator + auto-logging
│   ├── benchmark.js                 # Seeded multi-run benchmarking + baseline comparison
│   ├── validate.js                  # Official evaluator validation client (with local preflight fallback)
│   └── scenarios.js                 # Scenario discovery & JSON loader
├── logs/                            # Automatically recorded JSON execution history
├── tests/                           # Core kinematics & simulation unit tests
└── docs/                            # Technical specifications, API docs, templates, licenses
```

## Determinism & Browser/Headless Parity

1. None of the five modules under `packages/` import `three`, `fs`, `path`, or DOM APIs.
2. Both `cli/sim.js` and `apps/dashboard/src/main.js` instantiate the exact same `SimulationEngine` and `createRobotTools`, then invoke `candidate/controller/missionController.js`.
3. The Three.js viewport (`apps/dashboard/src/scene3d.js`) strictly renders recorded deterministic simulation frames.
4. Official grading runs inside a separate private evaluator repository against a tamper-proof canonical copy of `packages/` in an isolated subprocess.
