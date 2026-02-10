import { useBridgeStore } from "@/lib/bridge-store";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { 
  Circle, 
  Square, 
  Target, 
  Wand2, 
  Palette,
  Scissors,
  Music,
  LayoutTemplate,
  Sparkles,
  Command,
  type LucideIcon
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const iconMap: Record<string, LucideIcon> = {
  Circle, Square, Target, Wand2, Palette, Scissors, Music,
  LayoutTemplate, Sparkles, Command,
};

interface Script {
  id: string;
  name: string;
  intent: string;
  category: string;
  context: string;
  params: string | null;
  icon: string | null;
  color: string | null;
  isFavorite: boolean | null;
  sortOrder: number | null;
}

export function CommandPalette() {
  const { executeCommand, context } = useBridgeStore();

  const { data: scripts = [], isLoading } = useQuery<Script[]>({
    queryKey: ["/api/scripts", context],
    queryFn: async () => {
      const res = await fetch(`/api/scripts?context=${context}`);
      if (!res.ok) throw new Error("Failed to fetch scripts");
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-32 rounded-lg bg-muted/20 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <AnimatePresence mode="popLayout">
        {scripts.map((script, idx) => {
          const IconComponent = iconMap[script.icon || "Command"] || Command;
          const parsedParams = script.params ? JSON.parse(script.params) : {};
          
          return (
            <motion.div
              key={script.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.2, delay: idx * 0.05 }}
            >
              <Button
                variant="outline"
                data-testid={`btn-script-${script.id}`}
                className={`w-full h-32 flex flex-col items-center justify-center gap-3 border ${script.color || ""} transition-all duration-300 relative overflow-hidden group`}
                onClick={() => executeCommand(script.intent, parsedParams)}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="p-3 rounded-full bg-background/50 backdrop-blur-sm shadow-sm group-hover:scale-110 transition-transform duration-300">
                  <IconComponent className="w-5 h-5" />
                </div>
                <span className="font-medium text-sm">{script.name}</span>
              </Button>
            </motion.div>
          );
        })}
      </AnimatePresence>
      
      {scripts.length === 0 && !isLoading && (
        <div className="col-span-full py-12 text-center text-muted-foreground border border-dashed rounded-lg bg-muted/5">
          <p>No quick actions available for this context.</p>
        </div>
      )}
    </div>
  );
}
