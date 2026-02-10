import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useBridgeStore } from "@/lib/bridge-store";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Star, History, Command } from "lucide-react";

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

export function ScriptLibrary() {
  const [searchQuery, setSearchQuery] = useState("");
  const { executeCommand } = useBridgeStore();

  const { data: allScripts = [] } = useQuery<Script[]>({
    queryKey: ["/api/scripts"],
    queryFn: async () => {
      const res = await fetch("/api/scripts");
      if (!res.ok) throw new Error("Failed to fetch scripts");
      return res.json();
    },
  });

  const { data: searchResults } = useQuery<Script[]>({
    queryKey: ["/api/scripts", "search", searchQuery],
    queryFn: async () => {
      const res = await fetch(`/api/scripts?search=${encodeURIComponent(searchQuery)}`);
      if (!res.ok) throw new Error("Failed to search");
      return res.json();
    },
    enabled: searchQuery.length > 0,
  });

  const toggleFavorite = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/scripts/${id}/favorite`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to toggle favorite");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scripts"] });
    },
  });

  const displayScripts = searchQuery.length > 0 ? (searchResults || []) : allScripts;

  const favorites = displayScripts.filter(s => s.isFavorite);
  const grouped = displayScripts.reduce<Record<string, Script[]>>((acc, s) => {
    if (!s.isFavorite) {
      const cat = s.category || "Other";
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(s);
    }
    return acc;
  }, {});

  return (
    <div className="h-full flex flex-col border-r border-border bg-card/30">
      <div className="p-4 border-b border-border space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold tracking-tight" data-testid="text-library-title">Library</h2>
        </div>
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search scripts..." 
            className="pl-8 h-9 bg-background/50 border-input/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="input-search-scripts"
          />
        </div>
      </div>
      
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-4">
          {favorites.length > 0 && (
            <div className="px-2">
              <h3 className="text-xs font-medium text-muted-foreground mb-2 px-2 uppercase tracking-wider">
                Favorites
              </h3>
              <div className="space-y-1">
                {favorites.map((item) => (
                  <div key={item.id} className="flex items-center group">
                    <Button
                      variant="ghost"
                      data-testid={`btn-library-script-${item.id}`}
                      className="flex-1 justify-start gap-2 h-9 text-sm font-normal text-muted-foreground hover:text-foreground hover:bg-accent/50"
                      onClick={() => executeCommand(item.intent, item.params ? JSON.parse(item.params) : {})}
                    >
                      <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />
                      <span className="truncate">{item.name}</span>
                    </Button>
                    <button
                      onClick={() => toggleFavorite.mutate(item.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-yellow-500 transition-all"
                      data-testid={`btn-unfav-${item.id}`}
                    >
                      <Star className="w-3 h-3 fill-current" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="px-2">
              <h3 className="text-xs font-medium text-muted-foreground mb-2 px-2 uppercase tracking-wider">
                {category}
              </h3>
              <div className="space-y-1">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center group">
                    <Button
                      variant="ghost"
                      data-testid={`btn-library-script-${item.id}`}
                      className="flex-1 justify-start gap-2 h-9 text-sm font-normal text-muted-foreground hover:text-foreground hover:bg-accent/50"
                      onClick={() => executeCommand(item.intent, item.params ? JSON.parse(item.params) : {})}
                    >
                      <Command className="w-3.5 h-3.5 opacity-70" />
                      <span className="truncate">{item.name}</span>
                    </Button>
                    <button
                      onClick={() => toggleFavorite.mutate(item.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-yellow-500 transition-all"
                      data-testid={`btn-fav-${item.id}`}
                    >
                      <Star className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
      
      <div className="p-4 border-t border-border">
        <Button variant="outline" className="w-full justify-start gap-2 text-muted-foreground" data-testid="btn-recent-scripts">
          <History className="w-4 h-4" />
          Recent Scripts
        </Button>
      </div>
    </div>
  );
}
