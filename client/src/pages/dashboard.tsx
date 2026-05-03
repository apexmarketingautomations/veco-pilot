import { BridgeConnection } from "@/components/dashboard/bridge-connection";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { ConsoleOutput } from "@/components/dashboard/console-output";
import { MagicBar } from "@/components/dashboard/magic-bar";
import { ScriptLibrary } from "@/components/dashboard/script-library";
import { useBridgeStore } from "@/lib/bridge-store";
import { useLocation } from "wouter";
import { 
  Layers, 
  Palette, 
  Scissors, 
  Music,
  Settings,
  Menu,
  GitBranch,
  LayoutDashboard,
  Github,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

export default function Dashboard() {
  const { context, setContext } = useBridgeStore();
  const [, navigate] = useLocation();

  const contexts = [
    { id: "fusion", label: "Fusion", icon: Layers },
    { id: "color", label: "Color", icon: Palette },
    { id: "edit", label: "Edit", icon: Scissors },
    { id: "fairlight", label: "Audio", icon: Music },
  ] as const;

  return (
    <div className="flex h-full bg-background text-foreground overflow-hidden">
      {/* Sidebar - Desktop */}
      <div className="hidden md:block w-64 h-full shrink-0">
        <ScriptLibrary />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="flex items-center justify-between p-4 border-b border-border bg-card/50 backdrop-blur-sm">
          <div className="flex items-center gap-4">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-72 border-r-border">
                <ScriptLibrary />
              </SheetContent>
            </Sheet>
            
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-blue-600 p-[1px] shadow-sm">
                <div className="w-full h-full rounded-lg bg-black flex items-center justify-center overflow-hidden">
                    <img src="/resolve-bridge-logo.png" alt="Logo" className="w-full h-full object-cover opacity-90" />
                </div>
              </div>
              <h1 className="font-bold tracking-tight hidden sm:block">Resolve Bridge</h1>
            </div>

            {/* Page nav */}
            <div className="flex items-center gap-1 ml-2">
              <button
                data-testid="nav-dashboard"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-background shadow-sm ring-1 ring-border text-foreground"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Scripts</span>
              </button>
              <button
                data-testid="nav-pipeline"
                onClick={() => navigate("/pipeline")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background/50 transition-all"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pipeline</span>
              </button>
              <button
                data-testid="nav-skills"
                onClick={() => navigate("/skills")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background/50 transition-all"
              >
                <Github className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Skills</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-muted/50 p-1 rounded-lg border border-border">
            {contexts.map((ctx) => (
              <button
                key={ctx.id}
                data-testid={`context-${ctx.id}`}
                onClick={() => setContext(ctx.id)}
                className={`
                  flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all
                  ${context === ctx.id 
                    ? "bg-background shadow-sm text-foreground ring-1 ring-border" 
                    : "text-muted-foreground hover:text-foreground hover:bg-background/50"}
                `}
              >
                <ctx.icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{ctx.label}</span>
              </button>
            ))}
          </div>

          <Button variant="ghost" size="icon" className="text-muted-foreground">
            <Settings className="w-5 h-5" />
          </Button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 pb-32">
          <div className="max-w-6xl mx-auto space-y-6">
            <BridgeConnection />
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-tight capitalize">
                  {context} Tools
                </h2>
                <span className="text-xs text-muted-foreground font-mono">
                  Context: {context.toUpperCase()}
                </span>
              </div>
              <CommandPalette />
            </div>

            <div className="h-[300px]">
              <ConsoleOutput />
            </div>
          </div>
        </div>

        {/* Magic Bar Overlay */}
        <MagicBar />
      </div>
    </div>
  );
}
