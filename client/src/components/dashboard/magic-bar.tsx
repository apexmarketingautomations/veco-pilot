import { useState } from "react";
import { useBridgeStore } from "@/lib/bridge-store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function MagicBar() {
  const { executeCommand, addLog } = useBridgeStore();
  const [query, setQuery] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsProcessing(true);
    try {
      // In a real app, this would send the query to an LLM to interpret intent
      // For this mockup, we'll simulate the "thinking" process
      addLog(`AI Processing: "${query}"...`, "info");
      
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Simulate successful execution of a generated script
      // Map natural language to YOLO-World intent
      await executeCommand("yolo_world", { prompt: query });
      setQuery("");
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-50">
      <motion.form 
        onSubmit={handleSubmit}
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative group"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-orange-500/20 via-purple-500/20 to-blue-500/20 rounded-xl blur-xl transition-opacity duration-500 opacity-75 group-hover:opacity-100" />
        
        <div className="relative flex items-center bg-background/90 backdrop-blur-md border border-white/10 rounded-xl shadow-2xl overflow-hidden ring-1 ring-white/5 group-focus-within:ring-primary/50 transition-all">
          <div className="pl-4 text-primary">
            {isProcessing ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Sparkles className="w-5 h-5" />
            )}
          </div>
          
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask AI to edit... (e.g., 'Add a glitch effect to the background')"
            className="border-0 bg-transparent h-14 px-4 text-base focus-visible:ring-0 placeholder:text-muted-foreground/50 font-medium"
            disabled={isProcessing}
          />
          
          <div className="pr-2">
            <Button 
              size="icon" 
              type="submit"
              disabled={!query.trim() || isProcessing}
              className="h-10 w-10 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground transition-all"
            >
              <ArrowRight className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </motion.form>
    </div>
  );
}
