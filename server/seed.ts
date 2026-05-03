import { db } from "./db";
import { scripts } from "@shared/schema";
import { sql } from "drizzle-orm";

const defaultScripts = [
  { name: "Add Circle Blur", intent: "mask_blur", category: "VFX / Fusion", context: "fusion", params: '{"shape":"Circle"}', icon: "Circle", color: "bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 border-orange-500/20", isFavorite: false, sortOrder: 0 },
  { name: "Add Box Blur", intent: "mask_blur", category: "VFX / Fusion", context: "fusion", params: '{"shape":"Rectangle"}', icon: "Square", color: "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 border-blue-500/20", isFavorite: false, sortOrder: 1 },
  { name: "Add Tracker", intent: "tracker", category: "VFX / Fusion", context: "fusion", params: '{}', icon: "Target", color: "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20 border-purple-500/20", isFavorite: false, sortOrder: 2 },
  { name: "AI Magic Mask (YOLO)", intent: "master_track", category: "VFX / Fusion", context: "fusion", params: '{"prompt":"person"}', icon: "Wand2", color: "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border-emerald-500/20", isFavorite: true, sortOrder: 3 },
  { name: "AI Beauty Mode", intent: "beauty_mode", category: "VFX / Fusion", context: "fusion", params: '{}', icon: "Sparkles", color: "bg-pink-500/10 text-pink-500 hover:bg-pink-500/20 border-pink-500/20", isFavorite: true, sortOrder: 4 },
  { name: "Teal & Orange", intent: "apply_look", category: "Color Grading", context: "color", params: '{"look":"teal_orange"}', icon: "Palette", color: "bg-cyan-500/10 text-cyan-500 hover:bg-cyan-500/20 border-cyan-500/20", isFavorite: true, sortOrder: 5 },
  { name: "Skin Tone Fix", intent: "apply_look", category: "Color Grading", context: "color", params: '{"look":"skin_fix"}', icon: "Wand2", color: "bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 border-rose-500/20", isFavorite: false, sortOrder: 6 },
  { name: "Cinematic Contrast", intent: "apply_look", category: "Color Grading", context: "color", params: '{"look":"cinematic"}', icon: "Command", color: "bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 border-amber-500/20", isFavorite: false, sortOrder: 7 },
  { name: "Auto White Balance", intent: "apply_look", category: "Color Grading", context: "color", params: '{"look":"white_balance"}', icon: "Command", color: "bg-sky-500/10 text-sky-500 hover:bg-sky-500/20 border-sky-500/20", isFavorite: false, sortOrder: 8 },
  { name: "Smart Cut", intent: "edit_action", category: "Editing", context: "edit", params: '{"action":"smart_cut"}', icon: "Scissors", color: "bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20 border-yellow-500/20", isFavorite: false, sortOrder: 9 },
  { name: "Auto Captions", intent: "edit_action", category: "Editing", context: "edit", params: '{"action":"captions"}', icon: "LayoutTemplate", color: "bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 border-indigo-500/20", isFavorite: false, sortOrder: 10 },
  { name: "Voice Isolation", intent: "audio_action", category: "Audio", context: "fairlight", params: '{"action":"isolate"}', icon: "Music", color: "bg-pink-500/10 text-pink-500 hover:bg-pink-500/20 border-pink-500/20", isFavorite: false, sortOrder: 11 },
  { name: "De-Esser Setup", intent: "audio_action", category: "Audio", context: "fairlight", params: '{"action":"de_esser"}', icon: "Command", color: "bg-violet-500/10 text-violet-500 hover:bg-violet-500/20 border-violet-500/20", isFavorite: false, sortOrder: 12 },
  { name: "Glitch Effect", intent: "fusion_effect", category: "VFX / Fusion", context: "fusion", params: '{"effect":"glitch"}', icon: "Command", color: "bg-red-500/10 text-red-500 hover:bg-red-500/20 border-red-500/20", isFavorite: false, sortOrder: 13 },
  { name: "Saber Glow", intent: "fusion_effect", category: "VFX / Fusion", context: "fusion", params: '{"effect":"saber_glow"}', icon: "Command", color: "bg-lime-500/10 text-lime-500 hover:bg-lime-500/20 border-lime-500/20", isFavorite: false, sortOrder: 14 },
  { name: "3D Text Intro", intent: "fusion_effect", category: "VFX / Fusion", context: "fusion", params: '{"effect":"3d_text"}', icon: "Command", color: "bg-teal-500/10 text-teal-500 hover:bg-teal-500/20 border-teal-500/20", isFavorite: false, sortOrder: 15 },

  // --- BLENDER ---
  { name: "Add Cube", intent: "blender_add_mesh", category: "3D / Blender", context: "blender", params: '{"type":"cube"}', icon: "Box", color: "bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 border-orange-500/20", isFavorite: false, sortOrder: 16 },
  { name: "Add Sphere", intent: "blender_add_mesh", category: "3D / Blender", context: "blender", params: '{"type":"sphere"}', icon: "Circle", color: "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 border-blue-500/20", isFavorite: false, sortOrder: 17 },
  { name: "Add 3D Text", intent: "blender_add_text", category: "3D / Blender", context: "blender", params: '{"text":"TITLE","extrude":0.05}', icon: "Type", color: "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20 border-purple-500/20", isFavorite: true, sortOrder: 18 },
  { name: "Metallic Material", intent: "blender_set_material", category: "3D / Blender", context: "blender", params: '{"name":"Metal","color":[0.8,0.8,0.9],"metallic":1.0,"roughness":0.1}', icon: "Sparkles", color: "bg-slate-500/10 text-slate-400 hover:bg-slate-500/20 border-slate-500/20", isFavorite: false, sortOrder: 19 },
  { name: "Neon Glow Material", intent: "blender_set_material", category: "3D / Blender", context: "blender", params: '{"name":"Neon","color":[0.0,0.8,1.0],"metallic":0.0,"roughness":0.0,"emission":2.0}', icon: "Zap", color: "bg-cyan-500/10 text-cyan-500 hover:bg-cyan-500/20 border-cyan-500/20", isFavorite: true, sortOrder: 20 },
  { name: "3-Point Light Rig", intent: "blender_add_light_rig", category: "3D / Blender", context: "blender", params: '{}', icon: "Sun", color: "bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20 border-yellow-500/20", isFavorite: true, sortOrder: 21 },
  { name: "Render Scene", intent: "blender_render", category: "3D / Blender", context: "blender", params: '{"output_path":"/tmp/render.png"}', icon: "Camera", color: "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border-emerald-500/20", isFavorite: false, sortOrder: 22 },
  { name: "Clear Scene", intent: "blender_delete_all", category: "3D / Blender", context: "blender", params: '{}', icon: "Trash2", color: "bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 border-rose-500/20", isFavorite: false, sortOrder: 23 },
];

export async function seedDatabase() {
  const existing = await db.select({ id: scripts.id }).from(scripts).limit(1);
  if (existing.length > 0) {
    return;
  }

  await db.insert(scripts).values(defaultScripts);
  console.log(`Seeded ${defaultScripts.length} default scripts.`);
}
