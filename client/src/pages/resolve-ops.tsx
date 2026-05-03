import { Cpu } from "lucide-react";

export default function ResolveOpsPage() {
  return (
    <div className="flex flex-col h-full items-center justify-center" style={{ backgroundColor: "#0B0F17" }}>
      <div
        className="flex flex-col items-center gap-4 p-10 rounded-2xl"
        style={{
          backgroundColor: "rgba(15,22,35,0.75)",
          border: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center"
          style={{ backgroundColor: "rgba(79,140,255,0.1)", border: "1px solid rgba(79,140,255,0.15)" }}
        >
          <Cpu className="w-6 h-6" style={{ color: "#6AA6FF" }} />
        </div>
        <div className="text-center space-y-1">
          <h2 className="font-semibold text-lg" style={{ color: "rgba(255,255,255,0.85)" }}>Resolve Ops</h2>
          <p className="text-sm" style={{ color: "rgba(255,255,255,0.40)" }}>Coming soon — Resolve project management and render operations will appear here.</p>
        </div>
      </div>
    </div>
  );
}
