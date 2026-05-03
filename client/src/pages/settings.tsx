import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useBridgeStore } from "@/lib/bridge-store";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import {
  Settings,
  Link2,
  Globe,
  Webhook,
  Copy,
  Check,
  Save,
  Cpu,
  RefreshCw,
} from "lucide-react";

interface BridgeSettings {
  bridgeUrl: string;
  defaultContext: string;
}

function Section({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<any>; children: React.ReactNode }) {
  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ backgroundColor: "rgba(15,22,35,0.75)", border: "1px solid rgba(255,255,255,0.06)", backdropFilter: "blur(12px)" }}
    >
      <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        <Icon className="w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.40)" }} />
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.55)" }}>{title}</span>
      </div>
      <div className="p-4 space-y-4">{children}</div>
    </div>
  );
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <button
      data-testid="btn-copy-webhook-url"
      onClick={copy}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono transition-all"
      style={{
        backgroundColor: copied ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.06)",
        border: `1px solid ${copied ? "rgba(34,197,94,0.25)" : "rgba(255,255,255,0.10)"}`,
        color: copied ? "#22C55E" : "rgba(255,255,255,0.60)",
      }}
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

export default function SettingsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { bridgeUrl: storedUrl, setBridgeUrl, checkConnection, isConnected } = useBridgeStore();

  const [bridgeInput, setBridgeInput] = useState(storedUrl);
  const [contextInput, setContextInput] = useState("fusion");

  const { data: dbSettings } = useQuery<BridgeSettings>({
    queryKey: ["/api/settings"],
    queryFn: () => fetch("/api/settings").then(r => r.json()),
  });

  useEffect(() => {
    if (dbSettings) {
      setBridgeInput(dbSettings.bridgeUrl || storedUrl);
      setContextInput(dbSettings.defaultContext || "fusion");
    }
  }, [dbSettings, storedUrl]);

  const saveSettings = useMutation({
    mutationFn: () =>
      apiRequest("PATCH", "/api/settings", { bridgeUrl: bridgeInput, defaultContext: contextInput }).then(r => r.json()),
    onSuccess: () => {
      setBridgeUrl(bridgeInput);
      qc.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Settings saved", description: "Bridge URL updated." });
    },
    onError: () => toast({ title: "Save failed", variant: "destructive" }),
  });

  const handleSaveAndConnect = () => {
    saveSettings.mutate(undefined, {
      onSuccess: () => {
        setTimeout(() => checkConnection(), 100);
      },
    });
  };

  const webhookUrl = typeof window !== "undefined"
    ? `${window.location.origin}/api/github/webhook`
    : "/api/github/webhook";

  const { data: webhookStatus } = useQuery({
    queryKey: ["/api/github/webhook/status"],
    queryFn: () => fetch("/api/github/webhook/status").then(r => r.json()),
  });

  const contexts = [
    { value: "fusion",    label: "Fusion",    desc: "VFX compositing" },
    { value: "color",     label: "Color",     desc: "Color grading" },
    { value: "edit",      label: "Edit",      desc: "Timeline editing" },
    { value: "fairlight", label: "Audio",     desc: "Audio mixing" },
    { value: "blender",   label: "Blender",   desc: "3D / Blender scenes" },
  ];

  return (
    <div className="flex flex-col h-full overflow-y-auto p-6 space-y-5">
      <div className="flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center"
          style={{ background: "linear-gradient(135deg,rgba(79,140,255,0.3),rgba(79,140,255,0.1))", border: "1px solid rgba(79,140,255,0.3)" }}
        >
          <Settings className="w-4 h-4" style={{ color: "#6AA6FF" }} />
        </div>
        <div>
          <h1 className="text-base font-bold" style={{ color: "rgba(255,255,255,0.92)" }}>Settings</h1>
          <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.40)" }}>
            Bridge configuration · Webhook · Defaults
          </p>
        </div>
      </div>

      <Section title="Bridge Connection" icon={Link2}>
        <div className="space-y-1.5">
          <label className="text-xs" style={{ color: "rgba(255,255,255,0.50)" }}>Bridge URL (Ngrok or localhost)</label>
          <div className="relative">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: "rgba(255,255,255,0.30)" }} />
            <Input
              data-testid="input-settings-bridge-url"
              value={bridgeInput}
              onChange={e => setBridgeInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSaveAndConnect()}
              placeholder="https://xxxx.ngrok.io  or  http://localhost:5050"
              className="pl-8 font-mono text-sm"
              style={{ backgroundColor: "rgba(11,15,23,0.8)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.85)" }}
            />
          </div>
          <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.30)" }}>
            Run <code className="font-mono">python local_bridge.py</code> on your Mac, then expose it with{" "}
            <code className="font-mono">ngrok http 5050</code>.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            data-testid="btn-settings-save-connect"
            onClick={handleSaveAndConnect}
            disabled={saveSettings.isPending}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all disabled:opacity-40"
            style={{ background: "linear-gradient(135deg,#4F8CFF,#6AA6FF)", color: "#fff", boxShadow: "0 0 16px rgba(79,140,255,0.25)" }}
          >
            <Save className="w-3.5 h-3.5" />
            Save & Connect
          </button>
          {isConnected && (
            <button
              data-testid="btn-settings-reconnect"
              onClick={() => checkConnection()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm transition-all"
              style={{ backgroundColor: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)", color: "rgba(255,255,255,0.60)" }}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reconnect
            </button>
          )}
          <span
            className="text-[10px] font-mono px-2 py-1 rounded-md"
            style={{
              backgroundColor: isConnected ? "rgba(34,197,94,0.12)" : "rgba(113,113,122,0.12)",
              color: isConnected ? "#22C55E" : "#71717A",
              border: `1px solid ${isConnected ? "rgba(34,197,94,0.25)" : "rgba(113,113,122,0.25)"}`,
            }}
          >
            {isConnected ? "● connected" : "○ offline"}
          </span>
        </div>
      </Section>

      <Section title="Default Context" icon={Cpu}>
        <p className="text-xs" style={{ color: "rgba(255,255,255,0.40)" }}>
          Which Resolve page scripts default to when no context is specified.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {contexts.map(ctx => {
            const active = contextInput === ctx.value;
            return (
              <button
                key={ctx.value}
                data-testid={`btn-context-${ctx.value}`}
                onClick={() => setContextInput(ctx.value)}
                className="flex flex-col items-start px-3 py-2.5 rounded-xl text-left transition-all"
                style={{
                  backgroundColor: active ? "rgba(79,140,255,0.10)" : "rgba(255,255,255,0.03)",
                  border: `1px solid ${active ? "rgba(79,140,255,0.30)" : "rgba(255,255,255,0.06)"}`,
                }}
              >
                <span className="text-sm font-semibold" style={{ color: active ? "#6AA6FF" : "rgba(255,255,255,0.75)" }}>
                  {ctx.label}
                </span>
                <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.35)" }}>{ctx.desc}</span>
              </button>
            );
          })}
        </div>
        <button
          data-testid="btn-settings-save-context"
          onClick={() => saveSettings.mutate()}
          disabled={saveSettings.isPending}
          className="text-xs px-3 py-1.5 rounded-lg transition-all disabled:opacity-40"
          style={{ backgroundColor: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)", color: "rgba(255,255,255,0.60)" }}
        >
          Save Default
        </button>
      </Section>

      <Section title="GitHub Webhook" icon={Webhook}>
        <p className="text-xs" style={{ color: "rgba(255,255,255,0.40)" }}>
          Add this URL to your GitHub repo (Settings → Webhooks) so pushes auto-sync Python skills to your bridge.
        </p>
        <div className="flex items-center gap-2">
          <div
            className="flex-1 px-3 py-2 rounded-lg font-mono text-[11px] truncate"
            style={{ backgroundColor: "rgba(11,15,23,0.8)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.70)" }}
          >
            {webhookUrl}
          </div>
          <CopyButton value={webhookUrl} />
        </div>
        <div className="grid grid-cols-2 gap-3 text-[11px]">
          {[
            ["Repo", webhookStatus?.repo ?? "starkidzz8719/stitch-skills"],
            ["Secret", "Use your STITCH_CALLBACK_SECRET env var"],
            ["Events", "push"],
            ["Last Ping", webhookStatus?.lastPing ? new Date(webhookStatus.lastPing).toLocaleString() : "Never"],
          ].map(([k, v]) => (
            <div key={k}>
              <p style={{ color: "rgba(255,255,255,0.35)" }}>{k}</p>
              <p className="font-mono truncate" style={{ color: "rgba(255,255,255,0.70)" }}>{v}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Bridge Script" icon={Settings}>
        <p className="text-xs" style={{ color: "rgba(255,255,255,0.40)" }}>
          Quick-start guide for running the local bridge on your machine.
        </p>
        <div
          className="p-3 rounded-xl font-mono text-[11px] space-y-1"
          style={{ backgroundColor: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.06)", color: "#6AA6FF" }}
        >
          {[
            "# 1. Install dependencies",
            "pip install flask flask-cors ultralytics opencv-python numpy",
            "",
            "# 2. Start the bridge (Resolve must be open)",
            "python local_bridge.py",
            "",
            "# 3. Expose it with Ngrok",
            "ngrok http 5050",
            "",
            "# 4. Paste the Ngrok URL above and click Save & Connect",
          ].map((line, i) => (
            <p key={i} style={{ color: line.startsWith("#") ? "rgba(255,255,255,0.35)" : "#6AA6FF" }}>{line || "\u00A0"}</p>
          ))}
        </div>
      </Section>
    </div>
  );
}
