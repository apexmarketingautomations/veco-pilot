"""
Blender Bridge Server
======================
Run this script INSIDE Blender's Scripting panel (or via --python flag).
It starts a Flask server on port 5051 that accepts commands from Resolve Bridge.

Usage inside Blender:
    1. Open Blender → Scripting workspace
    2. Load or paste this file
    3. Click Run Script
    4. The server starts on http://localhost:5051

Usage headless (background mode):
    blender --background --python blender_server.py

Requirements (install in Blender's Python):
    cd /Applications/Blender.app/Contents/Resources/4.x/python/bin
    ./pip3 install flask flask-cors

The main local_bridge.py automatically proxies /blender/* requests here.
"""

import threading
import json
import math

try:
    import bpy
    BLENDER_AVAILABLE = True
    print("[Blender Bridge] bpy imported successfully.")
except ImportError:
    BLENDER_AVAILABLE = False
    print("[Blender Bridge] WARNING: bpy not available. Running in DEMO mode.")

try:
    from flask import Flask, request, jsonify
    from flask_cors import CORS
except ImportError:
    raise RuntimeError("Flask not installed in Blender's Python. Run: pip install flask flask-cors")

app = Flask(__name__)
CORS(app)


# =============================================================================
# HELPERS
# =============================================================================

def demo(msg):
    return {"status": "success", "message": f"DEMO: {msg}"}


def run_in_main_thread(fn):
    """Execute fn in Blender's main thread via bpy.app.timers."""
    result = {}
    done = threading.Event()

    def _run():
        try:
            result["value"] = fn()
        except Exception as e:
            result["error"] = str(e)
        finally:
            done.set()
        return None  # don't repeat

    if BLENDER_AVAILABLE:
        bpy.app.timers.register(_run, first_interval=0)
        done.wait(timeout=10)
        if "error" in result:
            raise RuntimeError(result["error"])
        return result.get("value", "Done.")
    else:
        return fn()


# =============================================================================
# BLENDER OPERATIONS
# =============================================================================

def op_add_mesh(mesh_type="cube"):
    if not BLENDER_AVAILABLE:
        return demo(f"Would add {mesh_type} to scene.")

    bpy.ops.object.select_all(action="DESELECT")
    t = mesh_type.lower()
    if t == "cube":
        bpy.ops.mesh.primitive_cube_add()
    elif t == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16)
    elif t == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add()
    elif t == "plane":
        bpy.ops.mesh.primitive_plane_add()
    elif t == "torus":
        bpy.ops.mesh.primitive_torus_add()
    elif t == "monkey":
        bpy.ops.mesh.primitive_monkey_add()
    else:
        bpy.ops.mesh.primitive_cube_add()
    return f"Added {mesh_type} to scene."


def op_add_text(text="TITLE", extrude=0.05, size=1.0):
    if not BLENDER_AVAILABLE:
        return demo(f"Would add 3D text: '{text}'.")

    bpy.ops.object.text_add()
    obj = bpy.context.active_object
    obj.data.body = text
    obj.data.extrude = extrude
    obj.data.size = size
    return f"Added 3D text: '{text}'."


def op_set_material(name="Material", color=None, metallic=0.0, roughness=0.5, emission=0.0):
    if not BLENDER_AVAILABLE:
        return demo(f"Would apply material '{name}'.")

    if color is None:
        color = [0.8, 0.8, 0.8]

    obj = bpy.context.active_object
    if not obj:
        return "No active object. Select something first."

    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color[:3], 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission > 0:
        bsdf.inputs["Emission Strength"].default_value = emission
        bsdf.inputs["Emission Color"].default_value = (*color[:3], 1.0)

    output = nodes.new("ShaderNodeOutputMaterial")
    mat.node_tree.links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])

    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)

    return f"Applied '{name}' material (metallic={metallic}, roughness={roughness})."


def op_add_light(light_type="POINT", energy=1000, location=None):
    if not BLENDER_AVAILABLE:
        return demo(f"Would add {light_type} light.")

    if location is None:
        location = [4, -4, 6]

    bpy.ops.object.light_add(type=light_type, location=location)
    light_obj = bpy.context.active_object
    light_obj.data.energy = energy
    return f"Added {light_type} light at {location} with energy {energy}."


def op_add_light_rig():
    if not BLENDER_AVAILABLE:
        return demo("Would add 3-point light rig.")

    # Key light
    bpy.ops.object.light_add(type="AREA", location=[4, -2, 6])
    bpy.context.active_object.data.energy = 800
    bpy.context.active_object.name = "Key_Light"

    # Fill light
    bpy.ops.object.light_add(type="AREA", location=[-4, -2, 4])
    bpy.context.active_object.data.energy = 300
    bpy.context.active_object.name = "Fill_Light"

    # Rim light
    bpy.ops.object.light_add(type="SPOT", location=[0, 5, 6])
    bpy.context.active_object.data.energy = 500
    bpy.context.active_object.name = "Rim_Light"

    return "3-point light rig created (Key 800W, Fill 300W, Rim 500W)."


def op_render(output_path="/tmp/blender_render.png"):
    if not BLENDER_AVAILABLE:
        return demo(f"Would render to {output_path}.")

    bpy.context.scene.render.filepath = output_path
    bpy.context.scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)
    return f"Render complete. Saved to {output_path}."


def op_delete_all():
    if not BLENDER_AVAILABLE:
        return demo("Would clear the scene.")

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    return "Scene cleared."


def op_apply_modifier(modifier="SUBSURF", settings=None):
    if not BLENDER_AVAILABLE:
        return demo(f"Would apply {modifier} modifier.")

    obj = bpy.context.active_object
    if not obj:
        return "No active object selected."

    mod = obj.modifiers.new(name=modifier, type=modifier)
    if settings:
        for k, v in settings.items():
            try:
                setattr(mod, k, v)
            except Exception:
                pass
    return f"Applied {modifier} modifier to '{obj.name}'."


def op_set_camera(lens=50, location=None, look_at=None):
    if not BLENDER_AVAILABLE:
        return demo(f"Would set camera (lens={lens}mm).")

    cam_data = bpy.data.cameras.new("Camera")
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new("Camera", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    if location:
        cam_obj.location = location
    else:
        cam_obj.location = [7, -7, 5]

    if look_at:
        dx = look_at[0] - cam_obj.location[0]
        dy = look_at[1] - cam_obj.location[1]
        dz = look_at[2] - cam_obj.location[2]
        cam_obj.rotation_euler[0] = math.atan2(math.sqrt(dx**2 + dy**2), dz)
        cam_obj.rotation_euler[2] = math.atan2(dy, dx)

    return f"Camera set up with {lens}mm lens."


def op_set_background(color=None):
    if not BLENDER_AVAILABLE:
        return demo("Would set background color.")

    world = bpy.context.scene.world or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background") or world.node_tree.nodes.new("ShaderNodeBackground")

    if color == "transparent":
        bpy.context.scene.render.film_transparent = True
        return "Background set to transparent."
    elif color:
        bg.inputs["Color"].default_value = (*color[:3], 1.0)
        bpy.context.scene.render.film_transparent = False
        return f"Background color set to {color}."
    return "Background unchanged."


def op_export(fmt="gltf", path="/tmp/export"):
    if not BLENDER_AVAILABLE:
        return demo(f"Would export as {fmt.upper()} to {path}.")

    if fmt == "gltf":
        bpy.ops.export_scene.gltf(filepath=path + ".glb")
    elif fmt == "fbx":
        bpy.ops.export_scene.fbx(filepath=path + ".fbx")
    elif fmt == "obj":
        bpy.ops.export_scene.obj(filepath=path + ".obj")
    return f"Exported as {fmt.upper()} to {path}."


def op_get_scene_info():
    if not BLENDER_AVAILABLE:
        return {
            "objects": 3, "active": "Cube", "frame": 1,
            "render_engine": "CYCLES", "resolution": "1920x1080"
        }

    scene = bpy.context.scene
    return {
        "objects": len(scene.objects),
        "active": bpy.context.active_object.name if bpy.context.active_object else None,
        "frame": scene.frame_current,
        "render_engine": scene.render.engine,
        "resolution": f"{scene.render.resolution_x}x{scene.render.resolution_y}",
        "fps": scene.render.fps,
    }


# =============================================================================
# ROUTES
# =============================================================================

@app.route("/blender/state", methods=["GET"])
def blender_state():
    info = op_get_scene_info()
    return jsonify({"connected": True, **info})


@app.route("/blender/execute", methods=["POST"])
def blender_execute():
    data = request.json or {}
    intent = data.get("intent", "")
    params = {k: v for k, v in data.items() if k != "intent"}

    print(f"[Blender] Intent: {intent} | Params: {json.dumps(params)}")

    try:
        def _run():
            if intent == "blender_add_mesh":
                return op_add_mesh(params.get("type", "cube"))
            elif intent == "blender_add_text":
                return op_add_text(params.get("text", "TITLE"), params.get("extrude", 0.05), params.get("size", 1.0))
            elif intent == "blender_set_material":
                return op_set_material(
                    params.get("name", "Material"),
                    params.get("color"),
                    params.get("metallic", 0.0),
                    params.get("roughness", 0.5),
                    params.get("emission", 0.0),
                )
            elif intent == "blender_add_light":
                return op_add_light(params.get("type", "POINT"), params.get("energy", 1000), params.get("location"))
            elif intent == "blender_add_light_rig":
                return op_add_light_rig()
            elif intent == "blender_render":
                return op_render(params.get("output_path", "/tmp/blender_render.png"))
            elif intent == "blender_delete_all":
                return op_delete_all()
            elif intent == "blender_apply_modifier":
                return op_apply_modifier(params.get("modifier", "SUBSURF"), params.get("settings"))
            elif intent == "blender_set_camera":
                return op_set_camera(params.get("lens", 50), params.get("location"), params.get("look_at"))
            elif intent == "blender_set_background":
                return op_set_background(params.get("color"))
            elif intent == "blender_export":
                return op_export(params.get("format", "gltf"), params.get("path", "/tmp/export"))
            elif intent == "blender_get_scene_info":
                return str(op_get_scene_info())
            elif intent == "blender_keyframe":
                return demo(f"Would keyframe {params.get('property')} at frame {params.get('frame')}.")
            else:
                return f"Unknown Blender intent: {intent}"

        result = run_in_main_thread(_run) if BLENDER_AVAILABLE else _run()
        return jsonify({"status": "success", "message": result})

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


# =============================================================================
# MAIN
# =============================================================================

def start_server():
    print("=" * 50)
    print("  Blender Bridge Server")
    print("=" * 50)
    print(f"  Blender available: {BLENDER_AVAILABLE}")
    print("  Listening on http://localhost:5051")
    print("  The main local_bridge.py proxies /blender/* here.")
    print("=" * 50)
    app.run(host="0.0.0.0", port=5051, debug=False, use_reloader=False)


if __name__ == "__main__":
    if BLENDER_AVAILABLE:
        # Run Flask in a background thread so Blender's main loop stays free
        t = threading.Thread(target=start_server, daemon=True)
        t.start()
        print("[Blender Bridge] Server thread started on port 5051.")
    else:
        start_server()
