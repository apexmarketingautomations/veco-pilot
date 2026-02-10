import { BridgeConnection } from "@/components/dashboard/bridge-connection";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { ConsoleOutput } from "@/components/dashboard/console-output";
import { Separator } from "@/components/ui/separator";

export default function Dashboard() {
  return (
    <div className="min-h-screen bg-background text-foreground p-4 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto">
      {/* Header */}
      <header className="flex items-center gap-4 pb-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-blue-600 p-[1px] shadow-lg shadow-orange-500/20">
            <div className="w-full h-full rounded-xl bg-black/90 backdrop-blur-sm flex items-center justify-center overflow-hidden">
                <img src="/resolve-bridge-logo.png" alt="Logo" className="w-full h-full object-cover opacity-90" />
            </div>
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Resolve Bridge</h1>
          <p className="text-muted-foreground text-sm font-medium">Fusion Automation Assistant</p>
        </div>
      </header>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1">
        
        {/* Left Column: Controls */}
        <div className="lg:col-span-2 space-y-6">
          <BridgeConnection />
          
          <div>
            <div className="flex items-center justify-between mb-4">
               <h2 className="text-lg font-semibold tracking-tight">Fusion Tools</h2>
               <span className="text-xs text-muted-foreground bg-muted/50 px-2 py-1 rounded font-mono">v1.0.0</span>
            </div>
            <CommandPalette />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
             {/* Info Cards */}
             <div className="bg-card/50 border border-border rounded-lg p-4">
                <h3 className="text-sm font-medium text-muted-foreground mb-2">ACTIVE NODE</h3>
                <p className="text-xl font-mono text-primary truncate">Mediain1</p>
             </div>
             <div className="bg-card/50 border border-border rounded-lg p-4">
                <h3 className="text-sm font-medium text-muted-foreground mb-2">TIMELINE TC</h3>
                <p className="text-xl font-mono text-secondary">01:04:22:15</p>
             </div>
          </div>
        </div>

        {/* Right Column: Console */}
        <div className="lg:h-full min-h-[400px]">
          <ConsoleOutput />
        </div>

      </div>
    </div>
  );
}
