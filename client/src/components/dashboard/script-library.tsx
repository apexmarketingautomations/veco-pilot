import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Plus, Star, History, Command } from "lucide-react";

const scriptCategories = [
  {
    name: "Favorites",
    items: [
      { id: "fav1", name: "Teal & Orange Look", icon: Star },
      { id: "fav2", name: "Smooth Zoom Trans", icon: Star },
    ]
  },
  {
    name: "Color Grading",
    items: [
      { id: "col1", name: "Skin Tone Fixer", icon: Command },
      { id: "col2", name: "Cinematic Contrast", icon: Command },
      { id: "col3", name: "Auto White Balance", icon: Command },
    ]
  },
  {
    name: "VFX / Fusion",
    items: [
      { id: "vfx1", name: "Glitch Effect", icon: Command },
      { id: "vfx2", name: "Saber Glow", icon: Command },
      { id: "vfx3", name: "3D Text Intro", icon: Command },
    ]
  },
  {
    name: "Audio",
    items: [
      { id: "aud1", name: "Voice Isolation", icon: Command },
      { id: "aud2", name: "De-Esser Setup", icon: Command },
    ]
  }
];

export function ScriptLibrary() {
  return (
    <div className="h-full flex flex-col border-r border-border bg-card/30">
      <div className="p-4 border-b border-border space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold tracking-tight">Library</h2>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search scripts..." className="pl-8 h-9 bg-background/50 border-input/50" />
        </div>
      </div>
      
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-4">
          {scriptCategories.map((category) => (
            <div key={category.name} className="px-2">
              <h3 className="text-xs font-medium text-muted-foreground mb-2 px-2 uppercase tracking-wider">
                {category.name}
              </h3>
              <div className="space-y-1">
                {category.items.map((item) => (
                  <Button
                    key={item.id}
                    variant="ghost"
                    className="w-full justify-start gap-2 h-9 text-sm font-normal text-muted-foreground hover:text-foreground hover:bg-accent/50"
                  >
                    <item.icon className="w-3.5 h-3.5 opacity-70" />
                    <span className="truncate">{item.name}</span>
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
      
      <div className="p-4 border-t border-border">
        <Button variant="outline" className="w-full justify-start gap-2 text-muted-foreground">
          <History className="w-4 h-4" />
          Recent Scripts
        </Button>
      </div>
    </div>
  );
}
