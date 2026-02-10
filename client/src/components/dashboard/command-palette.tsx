import { useBridgeStore } from "@/lib/bridge-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Circle, 
  Square, 
  Target, 
  Wand2, 
  Layers, 
  Activity,
  Zap
} from "lucide-react";
import { motion } from "framer-motion";

interface Action {
  id: string;
  label: string;
  icon: React.ReactNode;
  intent: string;
  params?: any;
  color: string;
}

const actions: Action[] = [
  {
    id: "circle-blur",
    label: "Add Circle Blur",
    icon: <Circle className="w-5 h-5" />,
    intent: "mask_blur",
    params: { shape: "Circle" },
    color: "bg-orange-500/10 text-orange-500 hover:bg-orange-500/20 border-orange-500/20"
  },
  {
    id: "rect-blur",
    label: "Add Box Blur",
    icon: <Square className="w-5 h-5" />,
    intent: "mask_blur",
    params: { shape: "Rectangle" },
    color: "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 border-blue-500/20"
  },
  {
    id: "tracker",
    label: "Add Tracker",
    icon: <Target className="w-5 h-5" />,
    intent: "tracker",
    color: "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20 border-purple-500/20"
  },
  {
    id: "magic-mask",
    label: "Magic Mask",
    icon: <Wand2 className="w-5 h-5" />,
    intent: "magic_mask",
    color: "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 border-emerald-500/20"
  },
];

export function CommandPalette() {
  const { executeCommand, isConnected } = useBridgeStore();

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {actions.map((action, idx) => (
        <motion.div
          key={action.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: idx * 0.1 }}
        >
          <Button
            variant="outline"
            className={`w-full h-32 flex flex-col items-center justify-center gap-3 border ${action.color} transition-all duration-300 relative overflow-hidden group`}
            onClick={() => executeCommand(action.intent, action.params)}
            disabled={!isConnected}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="p-3 rounded-full bg-background/50 backdrop-blur-sm shadow-sm group-hover:scale-110 transition-transform duration-300">
              {action.icon}
            </div>
            <span className="font-medium">{action.label}</span>
          </Button>
        </motion.div>
      ))}
      
      {/* Placeholder / Future Features */}
      <Card className="col-span-2 md:col-span-4 p-6 border-dashed border-muted-foreground/20 bg-muted/5 mt-4">
        <div className="flex items-center gap-3 text-muted-foreground mb-4">
          <Layers className="w-5 h-5" />
          <h3 className="font-semibold">Quick Macros</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
             <Button variant="ghost" className="justify-start gap-2 h-auto py-3 font-mono text-xs" disabled>
                <Activity className="w-3 h-3" />
                Auto-Color Balance
             </Button>
             <Button variant="ghost" className="justify-start gap-2 h-auto py-3 font-mono text-xs" disabled>
                <Zap className="w-3 h-3" />
                Remove Silence
             </Button>
             <Button variant="ghost" className="justify-start gap-2 h-auto py-3 font-mono text-xs" disabled>
                <Layers className="w-3 h-3" />
                Flatten Timeline
             </Button>
        </div>
      </Card>
    </div>
  );
}
