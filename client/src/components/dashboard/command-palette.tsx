import { useBridgeStore } from "@/lib/bridge-store";
import { useQuery } from "@tanstack/react-query";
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
  type LucideIcon,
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-2xl animate-pulse"
            style={{ backgroundColor: "rgba(255,255,255,0.04)" }}
          />
        ))}
      </div>
    );
  }

  if (scripts.length === 0) {
    return (
      <div
        className="col-span-full py-10 text-center rounded-2xl"
        style={{
          backgroundColor: "rgba(15,22,35,0.5)",
          border: "1px dashed rgba(255,255,255,0.08)",
        }}
      >
        <p className="text-sm" style={{ color: "rgba(255,255,255,0.30)" }}>
          No quick actions available for this context.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <AnimatePresence mode="popLayout">
        {scripts.map((script, idx) => {
          const IconComponent = iconMap[script.icon || "Command"] || Command;
          const parsedParams = script.params ? JSON.parse(script.params) : {};

          return (
            <motion.button
              key={script.id}
              data-testid={`btn-script-${script.id}`}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.18, delay: idx * 0.04 }}
              whileHover={{ y: -2, boxShadow: "0 4px 20px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.10)" }}
              whileTap={{ scale: 0.97 }}
              onClick={() => executeCommand(script.intent, parsedParams)}
              className="flex flex-col items-center justify-center gap-3 h-28 rounded-2xl text-left relative overflow-hidden group"
              style={{
                backgroundColor: "rgba(15,22,35,0.75)",
                backdropFilter: "blur(12px)",
                border: "1px solid rgba(255,255,255,0.06)",
                boxShadow: "0 1px 3px rgba(0,0,0,0.4)",
              }}
            >
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                style={{
                  background:
                    "radial-gradient(circle at 50% 0%, rgba(79,140,255,0.08) 0%, transparent 70%)",
                }}
              />
              <div
                className="p-3 rounded-xl transition-transform duration-200 group-hover:scale-110"
                style={{
                  backgroundColor: "rgba(79,140,255,0.1)",
                  border: "1px solid rgba(79,140,255,0.12)",
                }}
              >
                <IconComponent
                  className="w-5 h-5"
                  style={{ color: "#6AA6FF" }}
                />
              </div>
              <span
                className="text-xs font-semibold px-2 text-center leading-tight"
                style={{ color: "rgba(255,255,255,0.80)" }}
              >
                {script.name}
              </span>
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
