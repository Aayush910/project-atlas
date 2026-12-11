# Level 3 — Live Prompt-Driven Object Segmentation & Localization

Give it a plain-English description and a video file or live stream. It segments the
described object pixel by pixel and reports its centroid, bounding box, orientation, area,
velocity and tracking status on every frame, at hundreds of FPS on a CPU.

## 1. Setup (under 2 minutes)

```bash
cd candidate/vision
pip install -r requirements.txt          # opencv-python + numpy only
python test_and_benchmark.py             # 18 offline checks + FPS benchmark (no key needed)
```

## 2. Plug in the live API key (zero code edits)

```bash
cp .env.example .env                     # then fill in the three values
```

| Variable | OpenAI-compatible example | Gemini example |
|---|---|---|
| `VISION_API_URL` | `https://api.openai.com/v1` | `https://generativelanguage.googleapis.com/v1beta` |
| `VISION_API_KEY` | `sk-...` | `AIza...` |
| `VISION_MODEL` | `gpt-4o-mini` / `gpt-4o` | `gemini-2.0-flash` |

The format is auto-detected (`generativelanguage` → Gemini, otherwise OpenAI
`/chat/completions`, which also covers OpenRouter, Groq, Together, vLLM and Ollama's OpenAI
endpoint). Force it with `VISION_API_FORMAT=openai|gemini`. You can also set the variables
directly in your shell instead of using `.env`. `.env` is git-ignored, so never commit a real key.

## 3. Run

```bash
# Complete video file (fed at its native frame rate, like a live stream)
python runner.py --prompt "the red coffee mug near the left edge" --video clip.mp4

# Live webcam with preview window (press q to quit)
python runner.py --prompt "the person holding a backpack" --live 0 --show

# Live stream URL (MJPEG / RTSP / HTTP) or a directory of frames
python runner.py --prompt "the silver wrench" --live rtsp://host/stream
python runner.py --prompt "the silver wrench" --live path/to/frames/

# Offline, no key: colour-word mock VLM, or paste a VLM/web-chat JSON answer
python runner.py --prompt "the red block" --video out/sample_input.mp4 --mock
python runner.py --prompt "the wrench" --video clip.mp4 --mock-json pasted_answer.json
```

Options: `--out DIR` (default `out/`), `--no-pace` (process a video as fast as possible),
`--no-video` (skip annotated.mp4), `--max-frames N`, `--work-width 320` (processing width).

Outputs:
- `out/tracks.jsonl` — one JSON per frame: `frame_idx, timestamp_ms, status, centroid_px,
  centroid_norm, bbox [x,y,w,h], obb, orientation_deg, area_px, area_pct, displacement_px,
  velocity_px_s, fps_instant, latency_ms, vlm_sync_age_ms`.
- `out/annotated.mp4` — semi-transparent mask, cyan contour, centroid cross, red principal-axis
  arrow, oriented box, status badge, FPS and VLM sync age.
- `out/summary.json` — avg/p95 latency, processing FPS, and every VLM call with its latency.

Python API (the same entry point every input mode uses):
```python
from segmenter_tracker import Pipeline
pipe = Pipeline()                                   # reads .env
result = pipe.process_frame(frame_bgr, timestamp_ms, "the red mug")
```

## 4. How it works

```
 frame ─► fast loop (every frame, ~2 ms @ 640x480) ───────────────► result + mask
            │ colour likelihood map (HSV LUT) in a window around the
            │ predicted position → threshold → open/close → best blob
            │ → teleport/area gates → moments geometry → status machine
            │
            └─ non-blocking submit (startup, every 3 s keyframe, every 1 s while LOST)
                   ▼
          background thread: VLM API ("where is <prompt>?" → JSON box)
                   → GrabCut inside the box → object mask → new colour model
                   → picked up by the fast loop on its next frame (poll, never wait)
```

| File | Role |
|---|---|
| `grounder.py` | `VisionGrounder` (OpenAI / Gemini / mock, env-configured, robust JSON parsing) + `AsyncGrounder` (background thread, one request in flight) + the grounding prompt |
| `segmenter_tracker.py` | `Pipeline.process_frame`: appearance model, search window, gates, `TRACKING / REACQUIRING / LOST` state machine, drift correction |
| `geometry.py` | Morphological cleaning, connected-component selection, centroid / bbox / principal-axis angle / OBB / area from image moments |
| `runner.py` | CLI for `--video` and `--live`, JSONL + annotated video writer, overlay |
| `test_and_benchmark.py` | Geometry unit tests, absence/re-entry clip test, FPS benchmark |

**Statuses:** `TRACKING` = valid mask this frame. `REACQUIRING` = brief miss (no mask is
reported), or a re-found object waiting for 3 consistent frames. `LOST` = no valid mask for 8
frames, or the VLM said twice that the object isn't visible; `area_px = 0`, no mask is invented.

## 5. Verified results (`python test_and_benchmark.py`)

- Geometry vs exact ground truth: centroid error ≤ 0.04 px, area error ≤ 1.1 %, angle error ≤ 0.02°.
- Clip with absence and re-entry (mock VLM with 0.4 s latency, fed at 30 FPS):
  LOST → REACQUIRING → TRACKING (locked at 533 ms) → LOST while absent (0 hallucinated frames)
  → REACQUIRING → TRACKING 67 ms after re-entry. Centroid median error 0.32 px, angle 0.35°.
- Throughput at 640×480 on a 2-core cloud CPU: **~500 FPS, avg 1.96 ms, p95 2.09 ms per frame**
  (`out/benchmark.json`), while VLM calls run in the background.

## 6. Known limits

The local tracker follows **colour appearance**. It is very fast and handles motion, rotation and
brief occlusion. It gets weaker when the target has the same colours as the background or a
nearby distractor, or is grey/black/silver on a grey scene. In those cases the periodic VLM
keyframes correct it. A heavier local model (e.g. an ONNX segmenter) would be the next step.
