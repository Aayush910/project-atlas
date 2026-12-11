# Level 3 Workspace — Live Prompt-Driven Object Segmentation & Localization

This directory is reserved for **Level 3 (Independent Computer Vision Task)** — open [`assessment/level-03/TASK.md`](../../assessment/level-03/TASK.md) for the full problem statement, constraints, and expected outputs.

Level 3 is **independent of the ATLAS-6R simulator** and has **no automated `npm run validate` check** — it is evaluated live with an unseen video or frame stream, a plain-English object description, and an evaluator-supplied VLM/LLM API key.

## Suggested Layout
- `grounder.*` — Pluggable async plain-English VLM/LLM grounding adapter (configured via `VISION_API_URL`, `VISION_API_KEY`, `VISION_MODEL`) + offline/mock test mode
- `segmenter_tracker.*` — Fast local segmentation, mask propagation, morphological cleaning, and spatial geometry extractor
- `runner.*` — CLI supporting `--prompt "<description>"` with both `--video <file>` and `--live <camera|frame_dir|stream>`
- `test_and_benchmark.*` — Synthetic mask-geometry unit test + sample clip run + CPU FPS benchmark
- `.env.example` — Template of environment variables for evaluator live API drop-in (never commit real API keys)
- `out/` — Sample `tracks.jsonl` and `annotated.mp4` verification artifacts

Update this `README.md` with exact install and run commands so the evaluator can test your pipeline in under 2 minutes.
