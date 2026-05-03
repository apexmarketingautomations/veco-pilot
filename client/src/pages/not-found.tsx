import { AlertCircle } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, navigate] = useLocation();
  return (
    <div
      className="flex flex-col h-full items-center justify-center"
      style={{ backgroundColor: "#0B0F17" }}
    >
      <div
        className="flex flex-col items-center gap-5 p-10 rounded-2xl max-w-sm text-center"
        style={{
          backgroundColor: "rgba(15,22,35,0.75)",
          border: "1px solid rgba(255,255,255,0.06)",
          backdropFilter: "blur(12px)",
        }}
      >
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center"
          style={{
            backgroundColor: "rgba(239,68,68,0.1)",
            border: "1px solid rgba(239,68,68,0.2)",
          }}
        >
          <AlertCircle className="w-6 h-6" style={{ color: "#EF4444" }} />
        </div>
        <div className="space-y-1">
          <h1
            className="text-xl font-bold"
            style={{ color: "rgba(255,255,255,0.90)" }}
          >
            404 — Page Not Found
          </h1>
          <p className="text-sm" style={{ color: "rgba(255,255,255,0.40)" }}>
            This route doesn't exist in the Apex control surface.
          </p>
        </div>
        <button
          onClick={() => navigate("/")}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-all"
          style={{
            background: "linear-gradient(135deg, #4F8CFF, #6AA6FF)",
            color: "#fff",
          }}
        >
          Back to Live Control
        </button>
      </div>
    </div>
  );
}
