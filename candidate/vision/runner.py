"""
Level 3 runner — plain-English prompt + video file OR live stream -> mask tracking.

Examples
  python runner.py --prompt "the red mug" --video clip.mp4
  python runner.py --prompt "the person holding a backpack" --live 0 --show     # webcam 0
  python runner.py --prompt "the silver wrench" --live frames_dir/              # frame directory
  python runner.py --prompt "the blue box" --live http://host:8080/video        # MJPEG/RTSP/HTTP
  python runner.py --prompt "the red mug" --video clip.mp4 --mock               # offline, no API key

Writes  out/tracks.jsonl  (one JSON per processed frame)  and  out/annotated.mp4  (overlay).
Every input mode goes through the same Pipeline.process_frame(frame, timestamp_ms, description).
"""

from __future__ import annotations

import argparse
import json
import math
import sys
import time
from pathlib import Path
from typing import Iterator, Optional, Tuple

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from grounder import VisionGrounder  # noqa: E402
from segmenter_tracker import Pipeline, TrackerConfig  # noqa: E402

STATUS_COLORS = {"TRACKING": (60, 200, 60), "REACQUIRING": (0, 190, 255), "LOST": (60, 60, 230)}
IMG_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


# ------------------------------------------------------------------------- sources
def video_source(path: str, pace: bool) -> Tuple[Iterator[Tuple[np.ndarray, float]], float]:
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise SystemExit(f"Cannot open video: {path}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0

    def gen():
        i, t0 = 0, time.time()
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            ts = i * 1000.0 / fps  # media time
            if pace:  # feed frames at the source rate, like a live stream
                delay = t0 + ts / 1000.0 - time.time()
                if delay > 0:
                    time.sleep(delay)
            yield frame, ts
            i += 1
        cap.release()
    return gen(), fps


def live_source(spec: str) -> Tuple[Iterator[Tuple[np.ndarray, float]], float]:
    p = Path(spec)
    if p.is_dir():  # sequential frame directory (e.g. frames dropped by another process)
        files = sorted(f for f in p.iterdir() if f.suffix.lower() in IMG_EXT)

        def gen_dir():
            t0 = time.time()
            for f in files:
                frame = cv2.imread(str(f))
                if frame is not None:
                    yield frame, (time.time() - t0) * 1000.0
        return gen_dir(), 30.0
    cap = cv2.VideoCapture(int(spec) if spec.isdigit() else spec)  # webcam index or stream URL
    if not cap.isOpened():
        raise SystemExit(f"Cannot open live source: {spec}")

    def gen_live():
        t0 = time.time()
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            yield frame, (time.time() - t0) * 1000.0  # wall-clock timestamps for live input
        cap.release()
    return gen_live(), cap.get(cv2.CAP_PROP_FPS) or 30.0


# ------------------------------------------------------------------------- overlay
def draw_overlay(frame: np.ndarray, mask: np.ndarray, r: dict, prompt: str, fps_avg: float) -> np.ndarray:
    out = frame.copy()
    color = STATUS_COLORS.get(r["status"], (200, 200, 200))
    if r["area_px"] > 0:
        tint = np.zeros_like(frame)
        tint[mask > 0] = (255, 80, 200)
        out = cv2.addWeighted(out, 1.0, tint, 0.45, 0)
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(out, contours, -1, (255, 255, 0), 2, cv2.LINE_AA)
        cx, cy = map(int, r["centroid_px"])
        cv2.drawMarker(out, (cx, cy), (0, 255, 255), cv2.MARKER_CROSS, 22, 2, cv2.LINE_AA)
        x, y, w, h = r["bbox"]
        cv2.rectangle(out, (x, y), (x + w, y + h), (200, 200, 200), 1, cv2.LINE_AA)
        obb = cv2.boxPoints(((r["obb"]["center"][0], r["obb"]["center"][1]),
                             tuple(r["obb"]["size"]), r["obb"]["angle_deg"]))
        cv2.polylines(out, [obb.astype(np.int32)], True, (0, 200, 255), 1, cv2.LINE_AA)
        th = math.radians(r["orientation_deg"])
        L = 0.6 * max(w, h)
        cv2.arrowedLine(out, (cx, cy), (int(cx + L * math.cos(th)), int(cy + L * math.sin(th))),
                        (0, 0, 255), 2, cv2.LINE_AA, tipLength=0.2)
    # status badge + stats
    cv2.rectangle(out, (8, 8), (8 + 150, 36), color, -1)
    cv2.putText(out, r["status"], (14, 29), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 2, cv2.LINE_AA)
    lines = [f"FPS {fps_avg:5.1f}  frame {r['latency_ms']:.1f} ms",
             f"prompt: {prompt[:48]}",
             f"VLM sync age: {'-' if r['vlm_sync_age_ms'] is None else int(r['vlm_sync_age_ms'])} ms"
             + ("  (VLM busy)" if r.get('vlm_busy') else "")]
    if r["area_px"] > 0:
        lines.append(f"c=({r['centroid_px'][0]:.0f},{r['centroid_px'][1]:.0f}) "
                     f"theta={r['orientation_deg']:.1f}deg area={r['area_pct']:.2f}%")
    for i, t in enumerate(lines):
        y = 56 + 20 * i
        cv2.putText(out, t, (10, y), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 3, cv2.LINE_AA)
        cv2.putText(out, t, (10, y), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    return out


# ---------------------------------------------------------------------------- main
def run(prompt: str, frames: Iterator, src_fps: float, out_dir: Path, grounder: VisionGrounder,
        cfg: TrackerConfig, show: bool = False, write_video: bool = True, max_frames: Optional[int] = None,
        quiet: bool = False) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    pipe = Pipeline(grounder, cfg)
    writer = None
    lat, n, t_first = [], 0, None
    with open(out_dir / "tracks.jsonl", "w", encoding="utf-8") as fh:
        for frame, ts in frames:
            if t_first is None:
                t_first = time.time()
            r = pipe.process_frame(frame, ts, prompt)
            lat.append(r["latency_ms"])
            n += 1
            fh.write(json.dumps(r) + "\n")
            fps_avg = 1000.0 / (sum(lat[-30:]) / len(lat[-30:]))  # processing capacity (FPS)
            if write_video or show:
                vis = draw_overlay(frame, pipe.mask_full, r, prompt, fps_avg)
                if write_video:
                    if writer is None:
                        h, w = vis.shape[:2]
                        writer = cv2.VideoWriter(str(out_dir / "annotated.mp4"),
                                                 cv2.VideoWriter_fourcc(*"mp4v"), src_fps, (w, h))
                    writer.write(vis)
                if show:
                    cv2.imshow("ATLAS Level 3 - prompt tracking (q to quit)", vis)
                    if cv2.waitKey(1) & 0xFF == ord("q"):
                        break
            if not quiet and n % 30 == 0:
                print(f"[frame {r['frame_idx']}] {r['status']:<11} area={r['area_pct']:.2f}% "
                      f"proc={fps_avg:.0f} FPS vlm_age={r['vlm_sync_age_ms']}", flush=True)
            if max_frames and n >= max_frames:
                break
    if writer is not None:
        writer.release()
    pipe.close()
    lat_sorted = sorted(lat) or [0]
    summary = {
        "frames": n,
        "avg_latency_ms": round(sum(lat) / max(1, len(lat)), 2),
        "p95_latency_ms": round(lat_sorted[int(0.95 * (len(lat_sorted) - 1))], 2),
        "processing_fps": round(1000.0 / max(1e-6, sum(lat) / max(1, len(lat))), 1),
        "wall_s": round(time.time() - (t_first or time.time()), 2),
        "grounding_calls": pipe.async_g.history,
        "backend": grounder.describe(),
    }
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--prompt", required=True, help='plain-English description, e.g. "the red coffee mug"')
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--video", help="complete video file")
    src.add_argument("--live", help="webcam index (0), frame directory, or stream URL (http/rtsp)")
    ap.add_argument("--out", default=str(HERE / "out"), help="output directory")
    ap.add_argument("--mock", action="store_true", help="offline mock grounder (colour words), no API key")
    ap.add_argument("--mock-json", help="file with a pasted VLM JSON answer, used as the grounding result")
    ap.add_argument("--backend", choices=["openai", "gemini", "mock"], help="override VISION_API_FORMAT detection")
    ap.add_argument("--no-pace", action="store_true", help="video: process as fast as possible (not real time)")
    ap.add_argument("--show", action="store_true", help="live preview window")
    ap.add_argument("--no-video", action="store_true", help="skip writing annotated.mp4")
    ap.add_argument("--max-frames", type=int)
    ap.add_argument("--work-width", type=int, default=320, help="processing width in px (default 320)")
    a = ap.parse_args(argv)

    backend = "mock" if a.mock or a.mock_json else a.backend
    grounder = VisionGrounder(backend=backend, mock_json=a.mock_json)
    print(f"[runner] grounding backend: {grounder.describe()}", flush=True)
    frames, fps = video_source(a.video, pace=not a.no_pace) if a.video else live_source(a.live)
    summary = run(a.prompt, frames, fps, Path(a.out), grounder, TrackerConfig(work_width=a.work_width),
                  show=a.show, write_video=not a.no_video, max_frames=a.max_frames)
    print(json.dumps({k: v for k, v in summary.items() if k != "grounding_calls"}, indent=2))
    print(f"[runner] wrote {Path(a.out) / 'tracks.jsonl'}" + ("" if a.no_video else f" and {Path(a.out) / 'annotated.mp4'}"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
