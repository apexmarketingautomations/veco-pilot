import { useState, useEffect } from "react";
import { useBridgeStore } from "@/lib/bridge-store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WifiOff, RefreshCw, Settings2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function BridgeConnection() {
  const { bridgeUrl, setBridgeUrl, isConnected, checkConnection } = useBridgeStore();
  const [isChecking, setIsChecking] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!loaded) {
      fetch("/api/settings")
        .then(res => res.json())
        .then(data => {
          if (data.bridgeUrl) {
            setBridgeUrl(data.bridgeUrl);
          }
          setLoaded(true);
        })
        .catch(() => setLoaded(true));
    }
  }, [loaded, setBridgeUrl]);

  const handleConnect = async () => {
    setIsChecking(true);
    await checkConnection();
    setIsChecking(false);
  };

  return (
    <Card className="border-border bg-card/50 backdrop-blur-sm overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          BRIDGE STATUS
        </CardTitle>
        <Badge
          variant={isConnected ? "default" : "destructive"}
          className={`px-3 py-1 text-xs font-mono transition-colors ${isConnected ? 'bg-emerald-500/20 text-emerald-500 hover:bg-emerald-500/30' : 'bg-destructive/20 text-destructive hover:bg-destructive/30'}`}
        >
          {isConnected ? (
            <span className="flex items-center gap-1.5" data-testid="status-online">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              ONLINE
            </span>
          ) : (
            <span className="flex items-center gap-1.5" data-testid="status-offline">
              <WifiOff className="w-3 h-3" />
              OFFLINE
            </span>
          )}
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between mb-4">
          <div className="space-y-1">
            <h3 className="text-2xl font-bold tracking-tight text-foreground">
              {isConnected ? "Connected to Resolve" : "Waiting for Connection"}
            </h3>
            <p className="text-xs text-muted-foreground font-mono">
              {bridgeUrl || "No URL configured"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowSettings(!showSettings)}
            className="text-muted-foreground hover:text-foreground"
            data-testid="btn-toggle-settings"
          >
            <Settings2 className="w-5 h-5" />
          </Button>
        </div>

        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="space-y-3 pt-2 pb-4"
            >
              <div className="flex gap-2">
                <Input
                  value={bridgeUrl}
                  onChange={(e) => setBridgeUrl(e.target.value)}
                  placeholder="https://your-ngrok-url.ngrok-free.app"
                  className="font-mono text-sm bg-background/50 border-input/50 focus-visible:ring-primary/50"
                  data-testid="input-bridge-url"
                />
                <Button
                  onClick={handleConnect}
                  disabled={isChecking}
                  className="bg-secondary text-secondary-foreground hover:bg-secondary/90"
                  data-testid="btn-connect"
                >
                  {isChecking ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Connect"}
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground">
                1. Run <code className="bg-muted px-1 rounded">python local_bridge.py</code> on your PC.
                2. Run <code className="bg-muted px-1 rounded">ngrok http 5050</code> and paste the URL above.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {!isConnected && !showSettings && (
          <Button
            variant="outline"
            className="w-full mt-2 border-dashed border-muted-foreground/30 hover:bg-accent/10 hover:border-accent"
            onClick={() => setShowSettings(true)}
            data-testid="btn-configure"
          >
            Configure Connection
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
