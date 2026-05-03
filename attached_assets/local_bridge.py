"""
Resolve Bridge - Local Python Bridge Server
=============================================
Save this file on your local machine (the one running DaVinci Resolve).
Run it with: python local_bridge.py

Requirements:
    pip install flask flask-cors ultralytics opencv-python numpy

Usage:
    1. Open DaVinci Resolve
    2. Run this script: python local_bridge.py
    3. (Optional) Use Ngrok to expose port 5050 if running Replit in cloud:
       ngrok http 5050
    4. Enter the Ngrok URL (or http://localhost:5050) in the Resolve Bridge dashboard
"""

import os
import sys
import json
import numpy as np
import cv2
from flask import Flask, request, jsonify
from flask_cors import CORS

# --- SETUP DAVINCI CONNECTION ---
try:
    import DaVinciResolveScript as dvr
    resolve = dvr.scriptapp("Resolve")
    fusion = resolve.Fusion()
    print("Connected to DaVinci Resolve.")
except ImportError:
    print("WARNING: Could not find DaVinci Resolve API.")
    print("Make sure Resolve is open and the scripting module path is correct.")
    print("Running in DEMO MODE (no Resolve commands will execute).")
    resolve = None
    fusion = None

app = Flask(__name__)
CORS(app)


# =============================================================================
# HELPER: Get current project/timeline/clip info
# =============================================================================
def get_current_clip_info():
    if not resolve:
        return None, None, None, None
    project = resolve.GetProjectManager().GetCurrentProject()
    timeline = project.GetCurrentTimeline()
    item = timeline.GetCurrentVideoItem()
    media_pool_item = item.GetMediaPoolItem()
    video_path = media_pool_item.GetClipProperty("File Path")
    return project, timeline, item, video_path


# =============================================================================
# FUSION COMMANDS
# =============================================================================
def add_mask_and_blur(shape="Circle"):
    if not fusion:
        return "DEMO: Would add {} mask and blur.".format(shape)

    comp = fusion.GetCurrentComp()
    comp.Lock()

    if shape.lower() == "rectangle":
        mask_node = comp.AddTool("RectangleMask")
    else:
        mask_node = comp.AddTool("EllipseMask")

    blur_node = comp.AddTool("Blur")
    blur_node.FindMainInput(1).ConnectTo(mask_node.FindMainOutput(1))

    comp.Unlock()
    return "Added {} Mask and Blur successfully.".format(shape)


def add_tracker():
    if not fusion:
        return "DEMO: Would add tracker node."

    comp = fusion.GetCurrentComp()
    comp.Lock()
    comp.AddTool("Tracker")
    comp.Unlock()
    return "Tracker node added."


def add_fusion_effect(effect="glitch"):
    if not fusion:
        return "DEMO: Would add {} effect.".format(effect)

    comp = fusion.GetCurrentComp()
    comp.Lock()

    if effect == "glitch":
        transform = comp.AddTool("Transform")
        transform.SetInput("Angle", 0.5)
        transform.SetInput("XSize", 1.02)
        color_corrector = comp.AddTool("ColorCorrector")
        color_corrector.SetInput("MidR", 1.2)
        color_corrector.SetInput("MidB", 0.8)
        color_corrector.FindMainInput(1).ConnectTo(transform.FindMainOutput(1))
        comp.Unlock()
        return "Glitch effect pipeline created (Transform + ColorCorrector)."

    elif effect == "saber_glow":
        glow = comp.AddTool("SoftGlow")
        glow.SetInput("Gain", 2.0)
        glow.SetInput("Threshold", 0.7)
        comp.Unlock()
        return "Saber Glow effect added."

    elif effect == "3d_text":
        text3d = comp.AddTool("Text3D")
        text3d.SetInput("StyledText", "TITLE")
        text3d.SetInput("Size", 0.15)
        comp.Unlock()
        return "3D Text Intro node added."

    comp.Unlock()
    return "Effect '{}' not recognized.".format(effect)


# =============================================================================
# AI MASKING - YOLOv8 Standard (master_track)
# =============================================================================
def master_track_and_mask(prompt="person"):
    if not resolve or not fusion:
        return "DEMO: Would run YOLOv8 masking for '{}'.".format(prompt)

    try:
        from ultralytics import YOLO
    except ImportError:
        return "ERROR: ultralytics not installed. Run: pip install ultralytics"

    _, _, _, video_path = get_current_clip_info()
    if not video_path:
        return "ERROR: No active clip found."

    print("Processing: {}".format(video_path))
    print("Searching for: '{}'".format(prompt))

    model = YOLO('yolov8n-seg.pt')

    output_folder = os.path.join(os.path.dirname(video_path), "AI_Masks")
    os.makedirs(output_folder, exist_ok=True)

    cap = cv2.VideoCapture(video_path)
    frame_count = 0

    print("AI Engine Started... Generating Masks...")

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break

        results = model.predict(frame, classes=[0], verbose=False)

        if results[0].masks is not None:
            mask_raw = results[0].masks.data[0].cpu().numpy()
            mask_img = cv2.resize(mask_raw, (frame.shape[1], frame.shape[0]))
            output_filename = os.path.join(output_folder, "mask_{:05d}.png".format(frame_count))
            cv2.imwrite(output_filename, mask_img * 255)

        frame_count += 1
        if frame_count % 50 == 0:
            print("Processed {} frames...".format(frame_count))

    cap.release()
    print("AI Processing Complete.")

    if frame_count == 0:
        return "No objects found matching '{}'. Try a different search term.".format(prompt)

    comp = fusion.GetCurrentComp()
    comp.Lock()

    loader = comp.AddTool("Loader")
    first_mask_file = os.path.join(output_folder, "mask_00000.png")
    loader.Map["Clip"] = first_mask_file

    blur = comp.AddTool("Blur")
    blur.FindMainInput(1991).ConnectTo(loader.FindMainOutput(1))

    comp.Unlock()
    return "Master Masking Complete. {} frames processed.".format(frame_count)


# =============================================================================
# AI MASKING - YOLO-World (Open Vocabulary)
# =============================================================================
def yolo_world_mask(prompt_text="face"):
    if not resolve or not fusion:
        return "DEMO: Would run YOLO-World masking for '{}'.".format(prompt_text)

    try:
        from ultralytics import YOLOWorld
    except ImportError:
        return "ERROR: ultralytics not installed. Run: pip install ultralytics"

    _, _, _, video_path = get_current_clip_info()
    if not video_path:
        return "ERROR: No active clip found."

    print("Processing: {}".format(video_path))
    print("Searching for: '{}'".format(prompt_text))

    model = YOLOWorld('yolov8s-world.pt')
    model.set_classes([prompt_text])

    results = model.predict(video_path, stream=True, save=False, conf=0.2)

    output_folder = os.path.join(os.path.dirname(video_path), "Masks_{}".format(prompt_text))
    os.makedirs(output_folder, exist_ok=True)

    frame_count = 0
    print("AI Engine Running...")

    for r in results:
        final_mask = np.zeros(r.orig_shape[:2], dtype=np.uint8)

        if r.masks is not None:
            for mask_data in r.masks.data:
                m = mask_data.cpu().numpy()
                m = cv2.resize(m, (r.orig_shape[1], r.orig_shape[0]))
                final_mask = np.maximum(final_mask, (m * 255).astype(np.uint8))

        filename = os.path.join(output_folder, "mask_{:05d}.png".format(frame_count))
        cv2.imwrite(filename, final_mask)

        frame_count += 1
        if frame_count % 100 == 0:
            print("Processed {} frames...".format(frame_count))

    print("Tracking Complete.")

    if frame_count == 0:
        return "No objects found matching '{}'. Try a different search term.".format(prompt_text)

    comp = fusion.GetCurrentComp()
    comp.Lock()

    loader = comp.AddTool("Loader")
    loader.Map["Clip"] = os.path.join(output_folder, "mask_00000.png")

    cc = comp.AddTool("ColorCorrector")
    cc.FindMainInput("EffectMask").ConnectTo(loader.FindMainOutput(1))

    comp.Unlock()
    return "Created mask for '{}'. {} frames processed.".format(prompt_text, frame_count)


# =============================================================================
# AI BEAUTY MODE
# =============================================================================
def beauty_mode():
    if not fusion:
        return "DEMO: Would create beauty mode pipeline."

    comp = fusion.GetCurrentComp()
    comp.Lock()

    cc_node = comp.AddTool("ColorCorrector")
    glow_node = comp.AddTool("SoftGlow")
    glow_node.SetInput("Gain", 0.5)
    glow_node.SetInput("Threshold", 0.6)

    glow_node.FindMainInput(1).ConnectTo(cc_node.FindMainOutput(1))

    comp.Unlock()
    return "Beauty Mode Pipeline Active: ColorCorrector + SoftGlow connected."


# =============================================================================
# COLOR GRADING
# =============================================================================
def apply_color_look(look="teal_orange"):
    if not resolve:
        return "DEMO: Would apply '{}' color look.".format(look)

    project = resolve.GetProjectManager().GetCurrentProject()
    timeline = project.GetCurrentTimeline()
    item = timeline.GetCurrentVideoItem()

    if look == "teal_orange":
        item.SetCDL({"Slope": [0.9, 1.0, 1.1], "Offset": [0.0, 0.0, -0.02], "Power": [1.0, 1.0, 0.95], "Saturation": 1.2})
        return "Applied Teal & Orange look."
    elif look == "skin_fix":
        item.SetCDL({"Slope": [1.05, 1.0, 0.95], "Offset": [0.01, 0.0, -0.01], "Power": [1.0, 1.0, 1.0], "Saturation": 0.95})
        return "Applied Skin Tone Fix."
    elif look == "cinematic":
        item.SetCDL({"Slope": [0.95, 0.95, 1.0], "Offset": [0.0, 0.0, 0.02], "Power": [1.1, 1.1, 1.0], "Saturation": 0.9})
        return "Applied Cinematic Contrast look."
    elif look == "white_balance":
        item.SetCDL({"Slope": [1.0, 1.0, 1.0], "Offset": [0.0, 0.0, 0.0], "Power": [1.0, 1.0, 1.0], "Saturation": 1.0})
        return "Auto White Balance applied (reset to neutral)."

    return "Unknown look: {}".format(look)


# =============================================================================
# EDIT PAGE ACTIONS
# =============================================================================
def edit_action(action="smart_cut"):
    if not resolve:
        return "DEMO: Would execute edit action '{}'.".format(action)

    project = resolve.GetProjectManager().GetCurrentProject()
    timeline = project.GetCurrentTimeline()

    if action == "smart_cut":
        return "Smart Cut: Use DaVinci's Scene Cut Detection from the timeline menu."
    elif action == "captions":
        return "Auto Captions: Use Edit > Auto Caption from the timeline menu in Resolve 19+."

    return "Unknown edit action: {}".format(action)


# =============================================================================
# AUDIO / FAIRLIGHT ACTIONS
# =============================================================================
def audio_action(action="isolate"):
    if not resolve:
        return "DEMO: Would execute audio action '{}'.".format(action)

    if action == "isolate":
        return "Voice Isolation: Apply DaVinci Neural Engine voice isolation from the Inspector in Fairlight."
    elif action == "de_esser":
        return "De-Esser: Add the De-Esser plugin from the Effects Library in Fairlight."

    return "Unknown audio action: {}".format(action)


# =============================================================================
# RESOLVE OPS HELPERS
# =============================================================================
def resolve_switch_page(page="color"):
    if not resolve:
        return "DEMO: Would switch to {} page.".format(page)
    pages = {"color": "Color", "edit": "Cut", "fusion": "Fusion", "deliver": "Deliver", "media": "Media", "fairlight": "Fairlight"}
    page_name = pages.get(page.lower(), "Color")
    resolve.OpenPage(page_name)
    return "Switched to {} page.".format(page_name)


def resolve_go_to_start():
    if not resolve:
        return "DEMO: Would go to timeline start."
    project = resolve.GetProjectManager().GetCurrentProject()
    timeline = project.GetCurrentTimeline()
    timeline.SetCurrentTimecode(timeline.GetStartTimecode())
    return "Moved playhead to timeline start."


def resolve_go_to_end():
    if not resolve:
        return "DEMO: Would go to timeline end."
    project = resolve.GetProjectManager().GetCurrentProject()
    timeline = project.GetCurrentTimeline()
    timeline.SetCurrentTimecode(timeline.GetEndTimecode())
    return "Moved playhead to timeline end."


def resolve_render_current_timeline():
    if not resolve:
        return "DEMO: Would render current timeline."
    project = resolve.GetProjectManager().GetCurrentProject()
    project.AddRenderJob()
    project.StartRendering()
    return "Render job queued and started."


def resolve_get_project_info():
    if not resolve:
        return {"project_name": "Demo Project", "timeline_name": "Demo Timeline",
                "current_page": "fusion", "fps": 24.0, "width": 1920, "height": 1080}
    try:
        pm = resolve.GetProjectManager()
        project = pm.GetCurrentProject()
        timeline = project.GetCurrentTimeline()
        settings = project.GetSetting()
        return {
            "project_name": project.GetName(),
            "timeline_name": timeline.GetName() if timeline else "No Timeline",
            "current_page": resolve.GetCurrentPage().lower() if resolve.GetCurrentPage() else "unknown",
            "fps": float(timeline.GetSetting("timelineFrameRate")) if timeline else 24.0,
            "width": int(settings.get("timelineResolutionWidth", 1920)),
            "height": int(settings.get("timelineResolutionHeight", 1080)),
        }
    except Exception as e:
        return {"error": str(e)}


# =============================================================================
# FLASK ROUTES
# =============================================================================

@app.route('/resolve/state', methods=['GET'])
def resolve_state():
    """Returns live DaVinci Resolve project/timeline state for the Resolve Ops dashboard."""
    if not resolve:
        return jsonify({
            "connected": False,
            "project_name": None,
            "timeline_name": None,
            "current_page": None,
            "fps": None,
            "width": None,
            "height": None,
        })
    try:
        info = resolve_get_project_info()
        info["connected"] = "error" not in info
        return jsonify(info)
    except Exception as e:
        return jsonify({"connected": False, "error": str(e)})


@app.route('/face-swap/trigger', methods=['POST'])
def face_swap_trigger():
    """Trigger a FaceFusion face swap job."""
    import subprocess
    data = request.json or {}
    job_id = data.get("job_id", str(_uuid.uuid4())[:8])
    source = data.get("source_path", "")
    target = data.get("target_path", "")
    output = data.get("output_path", "~/Desktop/facefusion_out.mp4")
    options = data.get("options", {})

    if not source or not target:
        return jsonify({"success": False, "error": "source_path and target_path are required"}), 400

    # Validate paths are local filesystem paths, not URLs or shell metacharacters
    import re as _re
    _safe_path_re = _re.compile(r'^[\w\-./\\ :]+$')
    for label, p in [("source_path", source), ("target_path", target), ("output_path", output)]:
        if not _safe_path_re.match(p):
            return jsonify({"success": False, "error": f"Invalid characters in {label}"}), 400

    # Validate option keys are alphanumeric-only (no shell injection via key names)
    _safe_key_re = _re.compile(r'^[a-zA-Z0-9_-]+$')
    for k in options.keys():
        if not _safe_key_re.match(str(k)):
            return jsonify({"success": False, "error": f"Invalid option key: {k}"}), 400

    cmd = [
        "python", "facefusion.py",
        "--source", os.path.expanduser(source),
        "--target", os.path.expanduser(target),
        "--output", os.path.expanduser(output),
        "--headless",
    ]
    for k, v in options.items():
        cmd += ["--{}".format(k), str(v)]

    try:
        # shell=False (default) — cmd is a list, so no shell injection is possible
        subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, shell=False)
        return jsonify({"success": True, "job_id": job_id, "status": "running", "output_path": output})
    except FileNotFoundError:
        return jsonify({"success": False, "error": "FaceFusion not found. Install it alongside local_bridge.py and run: python facefusion.py --install-dependencies"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        "status": "online",
        "resolve_connected": resolve is not None,
        "fusion_available": fusion is not None
    })


@app.route('/execute', methods=['POST'])
def execute_command():
    data = request.json
    intent = data.get("intent")
    params = data

    print("Received command: {} | Params: {}".format(intent, json.dumps(params)))

    try:
        # --- FUSION ---
        if intent == "mask_blur":
            shape = params.get("shape", "Circle")
            result = add_mask_and_blur(shape)
            return jsonify({"status": "success", "message": result})

        elif intent == "tracker":
            result = add_tracker()
            return jsonify({"status": "success", "message": result})

        elif intent == "master_track":
            prompt = params.get("prompt", "person")
            result = master_track_and_mask(prompt)
            return jsonify({"status": "success", "message": result})

        elif intent == "beauty_mode":
            result = beauty_mode()
            return jsonify({"status": "success", "message": result})

        elif intent == "fusion_effect":
            effect = params.get("effect", "glitch")
            result = add_fusion_effect(effect)
            return jsonify({"status": "success", "message": result})

        # --- YOLO-WORLD (Magic Bar) ---
        elif intent == "yolo_world":
            prompt = params.get("prompt", "face")
            result = yolo_world_mask(prompt)
            return jsonify({"status": "success", "message": result})

        # --- COLOR ---
        elif intent == "apply_look":
            look = params.get("look", "teal_orange")
            result = apply_color_look(look)
            return jsonify({"status": "success", "message": result})

        # --- EDIT ---
        elif intent == "edit_action":
            action = params.get("action", "smart_cut")
            result = edit_action(action)
            return jsonify({"status": "success", "message": result})

        # --- AUDIO ---
        elif intent == "audio_action":
            action = params.get("action", "isolate")
            result = audio_action(action)
            return jsonify({"status": "success", "message": result})

        # --- AI COMMAND (Magic Bar free-text) ---
        elif intent == "ai_command":
            prompt = params.get("prompt", "")
            result = yolo_world_mask(prompt)
            return jsonify({"status": "success", "message": result})

        # --- RESOLVE OPS ---
        elif intent == "switch_page":
            page = params.get("page", "color")
            result = resolve_switch_page(page)
            return jsonify({"status": "success", "message": result})

        elif intent == "go_to_start":
            result = resolve_go_to_start()
            return jsonify({"status": "success", "message": result})

        elif intent == "go_to_end":
            result = resolve_go_to_end()
            return jsonify({"status": "success", "message": result})

        elif intent == "render_current_timeline":
            result = resolve_render_current_timeline()
            return jsonify({"status": "success", "message": result})

        elif intent == "get_project_info":
            info = resolve_get_project_info()
            return jsonify({"status": "success", "message": "Project info retrieved.", "data": info})

        else:
            return jsonify({"status": "error", "message": "Unknown intent: {}".format(intent)}), 400

    except Exception as e:
        print("ERROR: {}".format(str(e)))
        return jsonify({"status": "error", "message": str(e)}), 500


# =============================================================================
# PIPELINE INTEGRATION
# Exposes the Python pipeline system (bridge.py, dag.py, etc.) over HTTP
# so the Resolve Bridge web dashboard can trigger and monitor jobs.
# =============================================================================

import threading
import uuid as _uuid

# Lazy imports — only loaded if the pipeline modules are present alongside this file
_pipeline_available = False
_RemotionClient = None
_run_full_pipeline = None

try:
    from bridge import RemotionClient as _RemotionClient, run_full_pipeline as _run_full_pipeline
    _pipeline_available = True
    print("Pipeline modules loaded (Remotion bridge available).")
except ImportError:
    print("Pipeline modules not found. Pipeline endpoints will return errors.")

# In-memory job store (replaces the web DB for the local side)
_pipeline_jobs = {}   # job_id -> dict
_watcher_thread = None
_watcher_running = False
_watcher_config = {}


def _run_pipeline_job(job_id, title, composition):
    """Background thread: runs the full pipeline and updates job state."""
    _pipeline_jobs[job_id]["status"] = "running"
    _pipeline_jobs[job_id]["events"].append({
        "type": "STEP_START", "step": "remotion_render",
        "input": {"title": title, "composition": composition}, "output": {}
    })

    if not _run_full_pipeline:
        _pipeline_jobs[job_id]["status"] = "failed"
        _pipeline_jobs[job_id]["error"] = "Pipeline modules not installed. Run: pip install mcp httpx"
        _pipeline_jobs[job_id]["events"].append({
            "type": "STEP_FAIL", "step": "remotion_render",
            "output": {"error": _pipeline_jobs[job_id]["error"]}
        })
        return

    try:
        result = _run_full_pipeline(title, composition_id=composition, verbose=True)
        if result.get("success"):
            _pipeline_jobs[job_id]["status"] = "complete"
            _pipeline_jobs[job_id]["progress"] = 100
            _pipeline_jobs[job_id]["video_url"] = result.get("video_url")
            _pipeline_jobs[job_id]["events"].append({
                "type": "STEP_COMPLETE", "step": "remotion_render",
                "output": result
            })
        else:
            _pipeline_jobs[job_id]["status"] = "failed"
            _pipeline_jobs[job_id]["error"] = result.get("error", "Unknown error")
            _pipeline_jobs[job_id]["events"].append({
                "type": "STEP_FAIL", "step": "remotion_render",
                "output": {"error": _pipeline_jobs[job_id]["error"]}
            })
    except Exception as e:
        _pipeline_jobs[job_id]["status"] = "failed"
        _pipeline_jobs[job_id]["error"] = str(e)
        _pipeline_jobs[job_id]["events"].append({
            "type": "STEP_FAIL", "step": "remotion_render", "output": {"error": str(e)}
        })


@app.route('/pipeline/trigger', methods=['POST'])
def pipeline_trigger():
    data = request.json or {}
    title = data.get("title", "Untitled")
    composition = data.get("composition", "HelloWorld")
    job_id = data.get("job_id") or str(_uuid.uuid4())[:8]

    _pipeline_jobs[job_id] = {
        "job_id": job_id, "title": title, "composition": composition,
        "status": "pending", "progress": 0,
        "video_url": None, "error": None, "events": []
    }

    t = threading.Thread(target=_run_pipeline_job, args=(job_id, title, composition), daemon=True)
    t.start()

    return jsonify({"success": True, "job_id": job_id, "status": "pending"})


@app.route('/pipeline/jobs', methods=['GET'])
def pipeline_list_jobs():
    jobs = [
        {k: v for k, v in j.items() if k != "events"}
        for j in _pipeline_jobs.values()
    ]
    return jsonify(jobs)


@app.route('/pipeline/jobs/<job_id>', methods=['GET'])
def pipeline_get_job(job_id):
    job = _pipeline_jobs.get(job_id)
    if not job:
        return jsonify({"error": "Job not found"}), 404
    return jsonify(job)


@app.route('/pipeline/watcher/status', methods=['GET'])
def pipeline_watcher_status():
    return jsonify({
        "status": "running" if _watcher_running else "stopped",
        "watch_dir": _watcher_config.get("watch_dir", "~/Desktop/AI_Incoming"),
        "output_dir": _watcher_config.get("output_dir", "~/Desktop/AI_Done"),
        "jobs_processed": len([j for j in _pipeline_jobs.values() if j["status"] == "complete"]),
    })


@app.route('/pipeline/watcher/start', methods=['POST'])
def pipeline_watcher_start():
    global _watcher_running, _watcher_config
    data = request.json or {}
    _watcher_config = {
        "watch_dir": data.get("watch_dir", "~/Desktop/AI_Incoming"),
        "output_dir": data.get("output_dir", "~/Desktop/AI_Done"),
    }

    if _watcher_running:
        return jsonify({"status": "already_running"})

    try:
        from watcher import VideoWatcher, Config
        cfg_obj = Config(overrides=_watcher_config)

        def _watch():
            global _watcher_running
            _watcher_running = True
            try:
                w = VideoWatcher(cfg_obj)
                w.start()
            except Exception as e:
                print("Watcher error: {}".format(e))
            finally:
                _watcher_running = False

        global _watcher_thread
        _watcher_thread = threading.Thread(target=_watch, daemon=True)
        _watcher_thread.start()
        return jsonify({"status": "started", **_watcher_config})
    except ImportError:
        # watcher.py not present — simulate for demo
        _watcher_running = True
        return jsonify({"status": "started (demo — watcher.py not found)", **_watcher_config})


@app.route('/pipeline/watcher/stop', methods=['POST'])
def pipeline_watcher_stop():
    global _watcher_running
    _watcher_running = False
    return jsonify({"status": "stopped"})


# =============================================================================
# BLENDER BRIDGE PROXY
# Proxies /blender/* requests to the blender_server.py running on port 5051.
# To use: open Blender → Scripting panel → run blender_server.py first.
# =============================================================================

import urllib.request as _urllib_req
import urllib.error as _urllib_err

BLENDER_SERVER_URL = "http://localhost:5051"


def _blender_proxy(path, method="GET", body=None):
    url = BLENDER_SERVER_URL + path
    data = json.dumps(body).encode() if body else None
    headers = {"Content-Type": "application/json"} if data else {}
    try:
        req = _urllib_req.Request(url, data=data, headers=headers, method=method)
        with _urllib_req.urlopen(req, timeout=10) as resp:
            return json.loads(resp.read().decode()), None
    except _urllib_err.URLError as e:
        return None, str(e)


@app.route('/blender/state', methods=['GET'])
def blender_state_proxy():
    data, err = _blender_proxy("/blender/state")
    if err:
        return jsonify({"connected": False, "error": "Blender server not running. Open Blender, load blender_server.py, and click Run Script."})
    return jsonify(data)


@app.route('/blender/execute', methods=['POST'])
def blender_execute_proxy():
    body = request.json or {}
    data, err = _blender_proxy("/blender/execute", method="POST", body=body)
    if err:
        return jsonify({"status": "error", "message": f"Blender server unreachable: {err}. Make sure blender_server.py is running inside Blender."}), 502
    return jsonify(data)


# =============================================================================
# MAIN
# =============================================================================
if __name__ == "__main__":
    print("=" * 50)
    print("  Resolve Bridge - Local Server")
    print("=" * 50)
    print()
    if resolve:
        print("  DaVinci Resolve: CONNECTED")
    else:
        print("  DaVinci Resolve: NOT FOUND (demo mode)")
    print()
    print("  Server starting on port 5050...")
    print("  Use Ngrok to expose this port to Replit:")
    print("    ngrok http 5050")
    print()
    print("=" * 50)
    app.run(host="0.0.0.0", port=5050, debug=False)
