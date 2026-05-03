#!/usr/bin/env python3
"""
friday_reel.py — "In-Head Friday Night" reel generator

Pipeline:
  Soul 2.0 (character DNA)
    → NanoBanana 2 (full scene, medias=[soul_ref])
    → Claude Vision selects best frame
    → Seedance 2.0 (animate, medias=[best_image])
    → Download 720p 9:16 video

Usage:
  python3 friday_reel.py
  python3 friday_reel.py --output ~/Desktop/reels --no-vision
"""

import argparse
import json
import os
import re
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from higgsfield import HiggsFieldClient
from job import PipelineJob
from events import Event, EventType
from store import EventStore

# ─────────────────────────────────────────────────────────────────────────────
# CREATIVE BRIEF
# ─────────────────────────────────────────────────────────────────────────────

REEL_SCRIPT = {
    "hook":  "I don't even know... it's fine. like.",
    "mid":   "I been good I think. it's just — you know when your brain just. won't. "
             "and you're not even sad it's just like... I don't know. it's a lot",
    "close": "anyway. I'm good.",
}

# Soul 2.0 — character DNA only. No scene context yet.
# Goal: lock in Layla's face, hair, skin so NB2 inherits it.
SOUL_PROMPT = (
    "Real woman late 20s. Long thick curly dark brown hair loosely down, natural volume. "
    "Light brown skin, curvy fuller figure. Minimal or no makeup. "
    "Relaxed natural expression — slightly tired, not performing. "
    "Oversized casual top. Neutral background. Soft directional light. "
    "Close portrait, 9:16 vertical."
)

# NanoBanana 2 — full scene with character transferred via medias reference.
# All of the visual brief is encoded here.
NB2_PROMPT = (
    "Hyper-realistic iPhone selfie caught in a real private moment. "
    "Real woman, long thick curly dark brown hair loosely down, light brown skin, curvy figure. "
    "Late Friday night, alone in bedroom. Oversized t-shirt, no makeup, natural tired eyes. "
    "Holding phone slightly above eye level, arm extended — face slightly off-center left, "
    "slight downward gaze like she's in her head about something. "
    "One warm lamp in background as only light source — slightly underexposed, "
    "one cheek lit the other in shadow. "
    "Real bedroom visible behind her: unmade bed, laundry pile, dark walls, dim. "
    "Composition slightly imperfect — forehead a bit too high in frame, accidental crop. "
    "Wide angle phone lens with mild barrel distortion. Not stabilized. "
    "No beauty filter. No cinematic look. Looks exactly like a real solo selfie at 1am. "
    "Shot on iPhone 15 Pro. Ultra-detailed: real skin pores, individual hair curls, "
    "slightly glossy tired eyes. 9:16 vertical. Photorealistic."
)

# Seedance 2.0 — animation direction. Minimal is everything here.
SEEDANCE_PROMPT = (
    "Quiet natural breathing, chest barely rising. "
    "Micro hand-shift like arm getting tired holding phone. "
    "One slow involuntary blink. Tiny head micro-tilt to one side. "
    "Slight camera drift — less than 2 pixels — like held by a tired hand. "
    "Not performing. Not reacting. Just existing in a quiet room alone at night. "
    "Late night stillness. Duration: 9 seconds. 9:16."
)


# ─────────────────────────────────────────────────────────────────────────────
# URL EXTRACTION
# ─────────────────────────────────────────────────────────────────────────────

def extract_urls(raw: str | dict) -> list[str]:
    """Pull https:// media URLs out of whatever the MCP response gives us."""
    text = raw if isinstance(raw, str) else json.dumps(raw)
    return re.findall(r'https://[^\s\'"<>]+\.(?:jpg|jpeg|png|webp|mp4|mov)', text)


def extract_ids(raw: str | dict) -> list[str]:
    """Pull generation IDs (uuid-like strings) from MCP response."""
    text = raw if isinstance(raw, str) else json.dumps(raw)
    return re.findall(r'\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b', text)


# ─────────────────────────────────────────────────────────────────────────────
# POLLING — Higgsfield generates async; poll until URLs appear
# ─────────────────────────────────────────────────────────────────────────────

def poll_for_urls(
    hf: HiggsFieldClient,
    media_type: str = "image",
    expected_count: int = 1,
    timeout: int = 300,
    interval: int = 8,
    baseline_urls: set | None = None,
) -> list[str]:
    """
    Poll show_generations until we get at least expected_count NEW URLs
    (urls not present in baseline_urls, if provided).
    Returns new URLs newest-first.
    """
    baseline = set(baseline_urls or [])
    deadline = time.time() + timeout
    while time.time() < deadline:
        raw  = hf.show_generations(media_type=media_type, size=16)
        all_urls = extract_urls(str(raw.get("data", raw)))
        new_urls  = [u for u in all_urls if u not in baseline]
        if len(new_urls) >= expected_count:
            return new_urls[:expected_count]
        print(f"  ⏳ waiting for generation... ({len(new_urls)}/{expected_count} new, {int(deadline - time.time())}s left)")
        time.sleep(interval)
    raise TimeoutError(f"Generation did not complete within {timeout}s")


# ─────────────────────────────────────────────────────────────────────────────
# VISION — pick best NanoBanana 2 image
# ─────────────────────────────────────────────────────────────────────────────

def vision_select_best(image_paths: list[str], hf: HiggsFieldClient) -> str:
    """
    Use Claude Vision to pick the most authentic late-night-selfie image.
    Falls back to first image if Vision call fails or ANTHROPIC_API_KEY missing.
    """
    import anthropic
    import base64

    key = os.environ.get("ANTHROPIC_API_KEY", "")
    if not key or len(image_paths) == 1:
        return image_paths[0]

    existing = [p for p in image_paths if Path(p).exists()]
    if not existing:
        return image_paths[0]

    client  = anthropic.Anthropic(api_key=key)
    content = []

    for i, path in enumerate(existing[:4]):
        try:
            data = base64.standard_b64encode(Path(path).read_bytes()).decode()
            content.append({
                "type": "image",
                "source": {"type": "base64", "media_type": "image/jpeg", "data": data},
            })
            content.append({"type": "text", "text": f"Image {i+1}: {path}"})
        except Exception:
            pass

    if not content:
        return image_paths[0]

    content.append({"type": "text", "text": (
        "Pick the single most authentic-looking late-night phone selfie. "
        "Criteria (ranked):\n"
        "1. Most natural/real — looks like a real person not AI\n"
        "2. Correct lighting — dark room, single warm lamp glow, underexposed\n"
        "3. Best imperfect composition — off-center, slightly accidental\n"
        "4. No artifacts on face, hair, hands\n\n"
        "Reply with ONLY the file path of the best image. Nothing else."
    )})

    try:
        resp = client.messages.create(
            model="claude-opus-4-7",
            max_tokens=256,
            messages=[{"role": "user", "content": content}],
        )
        winner = resp.content[0].text.strip()
        if winner in existing:
            return winner
    except Exception:
        pass

    return existing[0]


# ─────────────────────────────────────────────────────────────────────────────
# MAIN PIPELINE
# ─────────────────────────────────────────────────────────────────────────────

def run_friday_reel(output_dir: Path, use_vision: bool = True) -> Path:
    hf        = HiggsFieldClient()
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    work_dir  = output_dir / f"friday_reel_{timestamp}"
    work_dir.mkdir(parents=True, exist_ok=True)

    db_path = work_dir / "events.db"
    store   = EventStore(db_path)
    job     = PipelineJob(mode="AUTOPILOT", prompt="friday_reel", on_event=store.append)

    def emit(type, step, tool="", input=None, output=None):
        job.apply_event(Event.make(job.job_id, type, step=step, tool=tool,
                                   input=input or {}, output=output or {}))

    print(f"\n{'─'*55}")
    print("  IN-HEAD FRIDAY NIGHT REEL")
    print(f"  job: {job.job_id}   output: {work_dir}")
    print(f"{'─'*55}")
    print()
    print("  SCRIPT")
    print(f"  hook:  {REEL_SCRIPT['hook']}")
    print(f"  mid:   {REEL_SCRIPT['mid']}")
    print(f"  close: {REEL_SCRIPT['close']}")
    print()

    # ── STEP 1: Soul 2.0 — character reference ─────────────────────────────
    print("STEP 1 — Soul 2.0 character reference")
    emit(EventType.STEP_START, "soul_reference")
    emit(EventType.TOOL_CALL,  "soul_reference", tool="generate_image",
         input={"model": "soul_2_0", "prompt": SOUL_PROMPT[:60] + "..."})

    # Snapshot existing URLs before generating so polling only returns NEW ones
    _pre_soul = set(extract_urls(str(hf.show_generations(media_type="image", size=32).get("data", ""))))

    soul_raw = hf.generate_image(
        prompt=SOUL_PROMPT,
        model="soul_2_0",
        aspect_ratio="9:16",
        count=1,
    )
    print(f"  response: {str(soul_raw)[:120]}")

    # Extract or poll for soul image URL
    soul_urls = extract_urls(str(soul_raw.get("data", soul_raw)))
    if not soul_urls:
        print("  polling for soul reference...")
        soul_urls = poll_for_urls(hf, media_type="image", expected_count=1, timeout=180,
                                  baseline_urls=_pre_soul)

    soul_url = soul_urls[0]
    soul_path = work_dir / "soul_reference.jpg"
    if hf.download_generation(soul_url, str(soul_path)):
        print(f"  ✓ soul reference saved → {soul_path.name}")
    else:
        print(f"  ✗ could not download soul reference — proceeding without transfer")
        soul_path = None

    emit(EventType.TOOL_RESULT, "soul_reference", tool="generate_image",
         output={"url": soul_url, "local": str(soul_path) if soul_path else ""})
    emit(EventType.STEP_COMPLETE, "soul_reference",
         output={"image_paths": [str(soul_path)] if soul_path else []})

    # ── Upload soul ref to Higgsfield media library ─────────────────────────
    soul_media_id = None
    if soul_path and soul_path.exists():
        print("  uploading to Higgsfield media library...")
        up = hf.upload_media(str(soul_path))
        print(f"  upload response: {str(up)[:100]}")
        ids = extract_ids(str(up.get("data", up)))
        if ids:
            soul_media_id = ids[0]
            print(f"  ✓ media ID: {soul_media_id}")

    # ── STEP 2: NanoBanana 2 — full scene ──────────────────────────────────
    print()
    print("STEP 2 — NanoBanana 2  (scene + character transfer)")
    emit(EventType.STEP_START, "generate_image")
    emit(EventType.TOOL_CALL,  "generate_image", tool="generate_image",
         input={"model": "nano_banana_2", "count": 4})

    _pre_nb2 = set(extract_urls(str(hf.show_generations(media_type="image", size=32).get("data", ""))))

    medias = [soul_media_id] if soul_media_id else (
             [soul_url]      if soul_urls  else None)

    nb2_raw = hf.generate_image(
        prompt=NB2_PROMPT,
        model="nano_banana_2",
        aspect_ratio="9:16",
        count=4,
        medias=medias,
    )
    print(f"  response: {str(nb2_raw)[:120]}")

    nb2_urls = [u for u in extract_urls(str(nb2_raw.get("data", nb2_raw))) if u not in _pre_nb2]
    if len(nb2_urls) < 4:
        print(f"  polling for NanoBanana 2 images (got {len(nb2_urls)}/4)...")
        nb2_urls = poll_for_urls(hf, media_type="image", expected_count=4, timeout=300,
                                 baseline_urls=_pre_nb2)

    # Download all 4
    nb2_paths = []
    for i, url in enumerate(nb2_urls[:4]):
        p = work_dir / f"nb2_{i+1:02d}.jpg"
        if hf.download_generation(url, str(p)):
            nb2_paths.append(str(p))
            print(f"  ✓ nb2 image {i+1} → {p.name}")

    emit(EventType.TOOL_RESULT, "generate_image", tool="generate_image",
         output={"image_paths": nb2_paths})
    emit(EventType.STEP_COMPLETE, "generate_image", output={"image_paths": nb2_paths})

    # ── STEP 3: Vision selects best image ──────────────────────────────────
    print()
    print("STEP 3 — Vision: selecting best frame")
    emit(EventType.STEP_START, "select_image")

    if use_vision and nb2_paths:
        best_path = vision_select_best(nb2_paths, hf)
    else:
        best_path = nb2_paths[0] if nb2_paths else ""

    print(f"  ✓ selected: {Path(best_path).name}")
    emit(EventType.STEP_COMPLETE, "select_image", output={"selected_image": best_path})

    # ── STEP 4: Upload best image for Seedance ─────────────────────────────
    print()
    print("STEP 4 — Uploading selected image for Seedance")
    emit(EventType.STEP_START, "upload_for_video")

    best_media_id = None
    if best_path and Path(best_path).exists():
        up2 = hf.upload_media(best_path)
        ids2 = extract_ids(str(up2.get("data", up2)))
        if ids2:
            best_media_id = ids2[0]
            print(f"  ✓ media ID: {best_media_id}")
        else:
            print(f"  using URL fallback")

    best_media_ref = best_media_id or (nb2_urls[nb2_paths.index(best_path)]
                                       if best_path in nb2_paths else None)
    emit(EventType.STEP_COMPLETE, "upload_for_video",
         output={"media_id": best_media_id or ""})

    # ── STEP 5: Seedance 2.0 — animate ─────────────────────────────────────
    print()
    print("STEP 5 — Seedance 2.0: animating")
    emit(EventType.STEP_START, "animate")
    emit(EventType.TOOL_CALL,  "animate", tool="generate_video",
         input={"model": "seedance_2_0", "duration": 9})

    _pre_video = set(extract_urls(str(hf.show_generations(media_type="video", size=32).get("data", ""))))

    video_raw = hf.generate_video(
        prompt=SEEDANCE_PROMPT,
        model="seedance_2_0",
        aspect_ratio="9:16",
        duration=9,
        count=1,
        medias=[best_media_ref] if best_media_ref else None,
    )
    print(f"  response: {str(video_raw)[:120]}")

    video_urls = [u for u in extract_urls(str(video_raw.get("data", video_raw))) if u not in _pre_video]
    if not video_urls:
        print("  polling for video...")
        video_urls = poll_for_urls(hf, media_type="video", expected_count=1, timeout=600,
                                   baseline_urls=_pre_video)

    video_url  = video_urls[0]
    video_path = work_dir / "friday_reel_final.mp4"

    emit(EventType.TOOL_RESULT, "animate", tool="generate_video",
         output={"video_path": str(video_path), "url": video_url})

    # ── STEP 6: Download final video ────────────────────────────────────────
    print()
    print("STEP 6 — Downloading final video")
    emit(EventType.STEP_START, "render")

    if hf.download_generation(video_url, str(video_path)):
        size_mb = video_path.stat().st_size / 1_000_000
        print(f"  ✓ {video_path.name}  ({size_mb:.1f} MB)")
        emit(EventType.STEP_COMPLETE, "render",
             output={"video_path": str(video_path)})
        job.state["status"] = "COMPLETE"
    else:
        print(f"  ✗ download failed. URL: {video_url}")
        emit(EventType.STEP_FAIL, "render", output={"error": "download failed"})

    # ── Summary ─────────────────────────────────────────────────────────────
    print()
    print(f"{'─'*55}")
    print(f"  DONE  job={job.job_id}  events={len(job.events)}")
    print(f"  output: {work_dir}")
    print(f"{'─'*55}\n")

    _print_summary(work_dir, job, video_path if video_path.exists() else None)
    return video_path


# ─────────────────────────────────────────────────────────────────────────────
# SUMMARY
# ─────────────────────────────────────────────────────────────────────────────

def _print_summary(work_dir: Path, job: PipelineJob, video_path: Path | None) -> None:
    from replay import print_diff
    from store import EventStore
    db_path = work_dir / "events.db"
    if db_path.exists():
        store = EventStore(db_path)
        print_diff(job.job_id, store)

    print("  REEL SCRIPT")
    print(f"  ─────────────────────────────────────────────")
    for key, line in REEL_SCRIPT.items():
        label = key.upper().ljust(7)
        print(f"  {label}  {line}")
    print()

    if video_path and video_path.exists():
        print(f"  VIDEO → {video_path}")
    else:
        print("  Video not downloaded — check event log above for URL")
    print()


# ─────────────────────────────────────────────────────────────────────────────
# CLI
# ─────────────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Generate 'In-Head Friday Night' reel")
    parser.add_argument("--output", default=str(Path.home() / "Desktop" / "reels"),
                        help="Output directory (default: ~/Desktop/reels)")
    parser.add_argument("--no-vision", action="store_true",
                        help="Skip Claude Vision selection, use first NB2 image")
    args = parser.parse_args()

    token = os.environ.get("HIGGSFIELD_TOKEN", "")
    if not token:
        print("ERROR: HIGGSFIELD_TOKEN not set.")
        print("  export HIGGSFIELD_TOKEN=your_token_here")
        sys.exit(1)

    run_friday_reel(
        output_dir=Path(args.output).expanduser(),
        use_vision=not args.no_vision,
    )


if __name__ == "__main__":
    main()
