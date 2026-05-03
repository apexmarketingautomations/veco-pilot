#!/usr/bin/env python3
"""
Remotion → Resolve AI Bridge
==============================
Triggers a Remotion render via its local API, waits for completion,
and lets the AI Pipeline watcher pick it up automatically.

The full flow:
  1. You describe a video (or pass a titleText)
  2. Bridge sends POST /renders to Remotion server (localhost:3000)
  3. Remotion renders the video from React components
  4. On completion, render-queue.ts auto-copies .mp4 to ~/Desktop/AI_Incoming
  5. The Resolve AI watcher detects the new file
  6. Claude Vision analyzes every frame
  7. Color grade applied, imported to Resolve timeline
  8. Added to render queue → final export lands in ~/Desktop/AI_Done

Usage:
  python3 bridge.py "CrashConnect Promo Reel"
  python3 bridge.py --text "Product Launch Video" --composition HelloWorld
  python3 bridge.py --interactive
"""

import os
import sys
import json
import time
import argparse
import urllib.request
import urllib.error
from datetime import datetime
from pathlib import Path

# ── Config ────────────────────────────────────────────────────────────────────

REMOTION_SERVER  = os.environ.get("REMOTION_SERVER", "http://localhost:3000")
POLL_INTERVAL    = 2    # seconds between status checks
RENDER_TIMEOUT   = 600  # max seconds to wait for Remotion render


# ── Remotion API client ──────────────────────────────────────────────────────

class RemotionClient:
    """Simple HTTP client for the Remotion render server."""

    def __init__(self, base_url: str = REMOTION_SERVER):
        self.base_url = base_url.rstrip("/")

    def _request(self, method: str, path: str, data: dict = None) -> dict:
        url = f"{self.base_url}{path}"
        body = json.dumps(data).encode() if data else None
        req = urllib.request.Request(
            url, data=body, method=method,
            headers={"Content-Type": "application/json"} if body else {},
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode())
        except urllib.error.HTTPError as e:
            error_body = e.read().decode() if e.fp else ""
            raise RuntimeError(f"HTTP {e.code}: {error_body}") from e
        except urllib.error.URLError as e:
            raise RuntimeError(
                f"Cannot connect to Remotion server at {self.base_url}. "
                f"Is it running? (npm run dev)\n{e}"
            ) from e

    def create_render(self, title_text: str, composition_id: str = None) -> str:
        """Queue a render job. Returns job ID."""
        payload = {"titleText": title_text}
        if composition_id:
            payload["compositionId"] = composition_id
        result = self._request("POST", "/renders", payload)
        return result["jobId"]

    def get_status(self, job_id: str) -> dict:
        """Get render job status."""
        return self._request("GET", f"/renders/{job_id}")

    def list_jobs(self) -> list:
        """List all render jobs."""
        return self._request("GET", "/renders")

    def cancel(self, job_id: str) -> dict:
        """Cancel a render job."""
        return self._request("DELETE", f"/renders/{job_id}")


# ── Pipeline orchestrator ─────────────────────────────────────────────────────

def run_full_pipeline(
    title_text: str,
    composition_id: str = None,
    verbose: bool = True,
) -> dict:
    """
    Trigger Remotion render → wait for completion → AI Pipeline picks up the rest.
    Returns a dict with job info and final status.
    """
    client = RemotionClient()

    if verbose:
        print(f"\n{'='*60}")
        print(f"  Remotion → Resolve AI Pipeline")
        print(f"{'='*60}")
        print(f"  Title : {title_text}")
        print(f"  Comp  : {composition_id or 'HelloWorld (default)'}")
        print(f"  Server: {REMOTION_SERVER}")
        print(f"{'='*60}\n")

    # Step 1: Queue render
    if verbose:
        print("[1/3] Queuing Remotion render...")
    try:
        job_id = client.create_render(title_text, composition_id)
    except RuntimeError as e:
        print(f"\n  ERROR: {e}")
        return {"success": False, "error": str(e)}

    if verbose:
        print(f"  Job ID: {job_id}")

    # Step 2: Wait for render
    if verbose:
        print("\n[2/3] Rendering...")
    start = time.time()
    last_progress = -1

    while time.time() - start < RENDER_TIMEOUT:
        try:
            status = client.get_status(job_id)
        except Exception as e:
            if verbose:
                print(f"  Status check failed: {e}")
            time.sleep(POLL_INTERVAL)
            continue

        current_status = status.get("status", "unknown")

        if current_status == "in-progress":
            progress = status.get("progress", 0)
            pct = int(progress * 100) if isinstance(progress, float) else progress
            if pct != last_progress:
                if verbose:
                    bar = "█" * (pct // 5) + "░" * (20 - pct // 5)
                    print(f"  [{bar}] {pct}%", end="\r")
                last_progress = pct

        elif current_status == "completed":
            elapsed = time.time() - start
            if verbose:
                print(f"\n  ✓ Render complete in {elapsed:.1f}s")
                print(f"  Video URL: {status.get('videoUrl', 'N/A')}")
            break

        elif current_status == "failed":
            if verbose:
                print(f"\n  ✗ Render failed: {status.get('error', 'Unknown error')}")
            return {"success": False, "error": status.get("error"), "job_id": job_id}

        time.sleep(POLL_INTERVAL)
    else:
        if verbose:
            print(f"\n  ✗ Render timed out after {RENDER_TIMEOUT}s")
        return {"success": False, "error": "timeout", "job_id": job_id}

    # Step 3: AI Pipeline handoff
    if verbose:
        print("\n[3/3] Handing off to Resolve AI Pipeline...")
        print("  The render was auto-copied to ~/Desktop/AI_Incoming.")
        print("  If the watcher is running, it will:")
        print("    → Analyze frames with Claude Vision")
        print("    → Import into DaVinci Resolve")
        print("    → Apply color grade")
        print("    → Add to render queue → export to ~/Desktop/AI_Done")
        print(f"\n{'='*60}")
        print(f"  Pipeline triggered successfully.")
        print(f"{'='*60}\n")

    return {
        "success": True,
        "job_id": job_id,
        "video_url": status.get("videoUrl"),
        "title_text": title_text,
    }


# ── Interactive mode ──────────────────────────────────────────────────────────

def interactive_mode():
    """Interactive prompt loop for triggering renders."""
    print("\n  Remotion → Resolve AI Bridge (Interactive)")
    print("  Type a video title/description and press Enter.")
    print("  Type 'status' to check jobs, 'quit' to exit.\n")

    client = RemotionClient()

    while True:
        try:
            user_input = input("  render > ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\n  Goodbye.")
            break

        if not user_input:
            continue
        if user_input.lower() in ("quit", "exit", "q"):
            print("  Goodbye.")
            break
        if user_input.lower() == "status":
            try:
                jobs = client.list_jobs()
                if not jobs:
                    print("  No jobs.")
                else:
                    for j in jobs:
                        s = j.get("status", "?")
                        t = j.get("data", {}).get("titleText", "?")
                        p = j.get("progress", "")
                        pct = f" ({int(p*100)}%)" if isinstance(p, (int, float)) and s == "in-progress" else ""
                        print(f"    {j['jobId'][:8]}  {s.upper()}{pct}  '{t}'")
            except Exception as e:
                print(f"  Error: {e}")
            continue

        run_full_pipeline(user_input)


# ── CLI ───────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(
        description="Remotion → Resolve AI Bridge: trigger renders that auto-feed into the AI pipeline.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python3 bridge.py "CrashConnect Chase Reel"
  python3 bridge.py --text "Product Launch" --composition HelloWorld
  python3 bridge.py --interactive
  python3 bridge.py --status
""",
    )
    parser.add_argument("text", nargs="?", default=None,
                        help="Video title/text to render")
    parser.add_argument("--text", "-t", dest="text_flag", default=None,
                        help="Video title/text (alternative to positional)")
    parser.add_argument("--composition", "-c", default=None,
                        help="Remotion composition ID (default: HelloWorld)")
    parser.add_argument("--interactive", "-i", action="store_true",
                        help="Interactive prompt mode")
    parser.add_argument("--status", "-s", action="store_true",
                        help="Show all render jobs")
    parser.add_argument("--server", default=None,
                        help=f"Remotion server URL (default: {REMOTION_SERVER})")
    args = parser.parse_args()

    if args.server:
        global REMOTION_SERVER
        REMOTION_SERVER = args.server

    if args.status:
        client = RemotionClient()
        try:
            jobs = client.list_jobs()
            if not jobs:
                print("No render jobs.")
            else:
                for j in jobs:
                    s = j.get("status", "?")
                    t = j.get("data", {}).get("titleText", "?")
                    print(f"  {j['jobId'][:8]}…  {s.upper():12s}  '{t}'")
        except Exception as e:
            print(f"Error: {e}")
        return

    if args.interactive:
        interactive_mode()
        return

    title = args.text or args.text_flag
    if not title:
        parser.print_help()
        print("\nProvide a title: python3 bridge.py \"My Video Title\"")
        sys.exit(1)

    result = run_full_pipeline(title, args.composition)
    sys.exit(0 if result.get("success") else 1)


if __name__ == "__main__":
    main()
