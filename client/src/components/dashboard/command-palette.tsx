import { useBridgeStore } from "@/lib/bridge-store";
import { Button } from "@/components/ui/button";
import { 
  Circle, 
  Square, 
  Target, 
  Wand2, 
  Palette,
  Scissors,
  Music,
  Zap,
  LayoutTemplate,
  Sparkles
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Action {
  id: string;
  label: string;
  icon: React.ReactNode;
  intent: string;
  params?: any;
  color: string;
  context: "fusion" | "color" | "edit" | "fairlight" | "all";
}

const actions: Action[] = [
  // Fusion Actions
  {
    id: "circle-blur",
    label: "Add Circle Blur",
    icon: <Circle className="w-5 h-5" />,
    intent: "mask_blur",
    params: { shape: "Circle" },
    color: "bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 border-orange-500/20",
    context: "fusion"
  },
  {
    id: "rect-blur",
    label: "Add Box Blur",
    icon: <Square className="w-5 h-5" />,
    intent: "mask_blur",
    params: { shape: "Rectangle" },
    color: "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 border-blue-500/20",
    context: "fusion"
  },
  {
    id: "tracker",
    label: "Add Tracker",
    icon: <Target className="w-5 h-5" />,
    intent: "tracker",
    color: "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20 border-purple-500/20",
    context: "fusion"
  },
  {
    id: "magic-mask",
    label: "AI Magic Mask (YOLO)",
    icon: <Wand2 className="w-5 h-5" />,
    intent: "master_track",
    params: { prompt: "person" },
    color: "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border-emerald-500/20",
    context: "fusion"
  },
  {
    id: "beauty-mode",
    label: "AI Beauty Mode",
    icon: <Sparkles className="w-5 h-5" />,
    intent: "beauty_mode",
    color: "bg-pink-500/10 text-pink-500 hover:bg-pink-500/20 border-pink-500/20",
    context: "fusion"
  },
  
  // Color Page Actions
  {
    id: "teal-orange",
    label: "Teal & Orange",
    icon: <Palette className="w-5 h-5" />,
    intent: "apply_look",
    params: { look: "teal_orange" },
    color: "bg-cyan-500/10 text-cyan-500 hover:bg-cyan-500/20 border-cyan-500/20",
    context: "color"
  },
  {
    id: "skin-fix",
    label: "Skin Tone Fix",
    icon: <Wand2 className="w-5 h-5" />,
    intent: "apply_look",
    params: { look: "skin_fix" },
    color: "bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 border-rose-500/20",
    context: "color"
  },
  
  // Edit Page Actions
  {
    id: "smart-cut",
    label: "Smart Cut",
    icon: <Scissors className="w-5 h-5" />,
    intent: "edit_action",
    params: { action: "smart_cut" },
    color: "bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20 border-yellow-500/20",
    context: "edit"
  },
  {
    id: "add-captions",
    label: "Auto Captions",
    icon: <LayoutTemplate className="w-5 h-5" />,
    intent: "edit_action",
    params: { action: "captions" },
    color: "bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 border-indigo-500/20",
    context: "edit"
  },

  // Fairlight Actions
  {
    id: "voice-iso",
    label: "Voice Isolation",
    icon: <Music className="w-5 h-5" />,
    intent: "audio_action",
    params: { action: "isolate" },
    color: "bg-pink-500/10 text-pink-500 hover:bg-pink-500/20 border-pink-500/20",
    context: "fairlight"
  }
];

export function CommandPalette() {
  const { executeCommand, isConnected, context } = useBridgeStore();

  const filteredActions = actions.filter(
    a => a.context === context || a.context === "all"
  );

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <AnimatePresence mode="popLayout">
        {filteredActions.map((action, idx) => (
          <motion.div
            key={action.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2, delay: idx * 0.05 }}
          >
            <Button
              variant="outline"
              className={`w-full h-32 flex flex-col items-center justify-center gap-3 border ${action.color} transition-all duration-300 relative overflow-hidden group`}
              onClick={() => executeCommand(action.intent, action.params)}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="p-3 rounded-full bg-background/50 backdrop-blur-sm shadow-sm group-hover:scale-110 transition-transform duration-300">
                {action.icon}
              </div>
              <span className="font-medium">{action.label}</span>
            </Button>
          </motion.div>
        ))}
      </AnimatePresence>
      
      {filteredActions.length === 0 && (
        <div className="col-span-full py-12 text-center text-muted-foreground border border-dashed rounded-lg bg-muted/5">
          <p>No quick actions available for this context.</p>
        </div>
      )}
    </div>
  );
}
