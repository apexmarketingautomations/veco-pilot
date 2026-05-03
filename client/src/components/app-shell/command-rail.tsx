import { useLocation } from "wouter";
import { useBridgeStore } from "@/lib/bridge-store";
import { useTestStore } from "@/lib/test-store";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  GitBranch,
  Activity,
  Settings,
  Cpu,
  Link2,
  UserRound,
  Github,
  FlaskConical,
  Film,
} from "lucide-react";

function PulseDot({ status }: { status: "online" | "degraded" | "offline" }) {
  const color =
    status === "online"
      ? "#22C55E"
      : status === "degraded"
      ? "#EAB308"
      : "#3F3F46";
  return (
    <span className="relative flex items-center justify-center w-2 h-2">
      {status === "online" && (
        <span
          className="absolute inline-flex h-full w-full rounded-full animate-ping opacity-50"
          style={{ backgroundColor: color }}
        />
      )}
      <span
        className="relative inline-flex rounded-full w-2 h-2"
        style={{ backgroundColor: color }}
      />
    </span>
  );
}

const navItems = [
  { path: "/", label: "Live Control", icon: LayoutDashboard, testId: "nav-live-control" },
  { path: "/pipeline", label: "Pipeline Studio", icon: GitBranch, testId: "nav-pipeline-studio" },
  { path: "/face-swap", label: "Face Swap", icon: UserRound, testId: "nav-face-swap" },
  { path: "/higgsfield", label: "Higgsfield", icon: Film, testId: "nav-higgsfield" },
  { path: "/resolve-ops", label: "Resolve Ops", icon: Cpu, testId: "nav-resolve-ops" },
  { path: "/skills", label: "GitHub Skills", icon: Github, testId: "nav-github-skills" },
  { path: "/analytics", label: "Analytics", icon: Activity, testId: "nav-analytics" },
  { path: "/tests", label: "Test Suite", icon: FlaskConical, testId: "nav-tests" },
  { path: "/settings", label: "Settings", icon: Settings, testId: "nav-settings" },
];

export function CommandRail() {
  const [location, navigate] = useLocation();
  const { isConnected, bridgeUrl, setBridgeUrl, checkConnection } = useBridgeStore();
  const { running: testRunning, passed: testPassed, failed: testFailed } = useTestStore();
  const [urlInput, setUrlInput] = useState(bridgeUrl);

  useEffect(() => {
    setUrlInput(bridgeUrl);
  }, [bridgeUrl]);

  const handleConnect = () => {
    setBridgeUrl(urlInput);
    setTimeout(() => checkConnection(), 50);
  };

  return (
    <aside
      data-testid="command-rail"
      className="w-[260px] shrink-0 flex flex-col border-r h-full overflow-hidden"
      style={{
        backgroundColor: "#0F1623",
        borderColor: "rgba(255,255,255,0.06)",
      }}
    >
      <nav className="flex-1 py-3 px-2 space-y-0.5">
        <p
          className="px-3 pt-1 pb-2 text-[10px] font-mono uppercase tracking-widest"
          style={{ color: "rgba(255,255,255,0.25)" }}
        >
          Navigation
        </p>
        {navItems.map((item) => {
          const isActive = location === item.path;
          const isTestSuite = item.path === "/tests";
          const showBadge = isTestSuite && (testRunning || testPassed > 0 || testFailed > 0);
          const badgeColor = testRunning
            ? "#6AA6FF"
            : testFailed > 0
            ? "#EF4444"
            : "#22C55E";
          const badgeText = testRunning
            ? `${testPassed}/${testPassed + testFailed}`
            : testFailed > 0
            ? `${testPassed}✓ ${testFailed}✗`
            : `${testPassed}✓`;
          return (
            <motion.button
              key={item.path}
              data-testid={item.testId}
              onClick={() => navigate(item.path)}
              whileHover={{ x: 2 }}
              transition={{ duration: 0.15 }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left relative transition-colors"
              style={{
                backgroundColor: isActive
                  ? "rgba(79,140,255,0.1)"
                  : "transparent",
                color: isActive
                  ? "rgba(255,255,255,0.92)"
                  : "rgba(255,255,255,0.50)",
              }}
            >
              {isActive && (
                <span
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full"
                  style={{ backgroundColor: "#4F8CFF" }}
                />
              )}
              <item.icon
                className="w-4 h-4 shrink-0"
                style={{ color: isActive ? "#6AA6FF" : "rgba(255,255,255,0.40)" }}
              />
              <span className="text-sm font-medium flex-1">{item.label}</span>
              {showBadge && (
                <span
                  data-testid="badge-test-run"
                  className="shrink-0 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full flex items-center gap-1"
                  style={{
                    backgroundColor: `${badgeColor}20`,
                    color: badgeColor,
                    border: `1px solid ${badgeColor}40`,
                  }}
                >
                  {testRunning && (
                    <span
                      className="w-1.5 h-1.5 rounded-full animate-pulse"
                      style={{ backgroundColor: badgeColor }}
                    />
                  )}
                  {badgeText}
                </span>
              )}
            </motion.button>
          );
        })}
      </nav>

      <div
        className="mx-3 mb-3 p-3 rounded-xl space-y-3"
        style={{
          backgroundColor: "rgba(11,15,23,0.7)",
          border: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <p
          className="text-[10px] font-mono uppercase tracking-widest"
          style={{ color: "rgba(255,255,255,0.25)" }}
        >
          Connection Status
        </p>

        <div className="space-y-2">
          {(
            [
              { label: "Resolve", status: isConnected ? "online" : "offline" },
              { label: "Ngrok", status: bridgeUrl ? "online" : "offline" },
              { label: "API", status: "online" },
            ] as { label: string; status: "online" | "degraded" | "offline" }[]
          ).map(({ label, status }) => (
            <div key={label} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PulseDot status={status} />
                <span
                  className="text-xs font-mono"
                  style={{ color: "rgba(255,255,255,0.55)" }}
                >
                  {label}
                </span>
              </div>
              <span
                className="text-[10px] font-mono"
                style={{
                  color:
                    status === "online"
                      ? "#22C55E"
                      : "rgba(255,255,255,0.25)",
                }}
              >
                {status.toUpperCase()}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <div
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg"
            style={{ backgroundColor: "rgba(255,255,255,0.04)" }}
          >
            <Link2
              className="w-3 h-3 shrink-0"
              style={{ color: "rgba(255,255,255,0.30)" }}
            />
            <input
              data-testid="input-bridge-url-rail"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleConnect()}
              placeholder="ngrok URL…"
              className="flex-1 bg-transparent text-[11px] font-mono outline-none min-w-0"
              style={{ color: "rgba(255,255,255,0.70)", caretColor: "#4F8CFF" }}
            />
          </div>
          <button
            data-testid="btn-rail-connect"
            onClick={handleConnect}
            className="w-full py-1.5 rounded-lg text-xs font-semibold transition-all"
            style={{
              background: "linear-gradient(90deg, #4F8CFF, #6AA6FF)",
              color: "#fff",
            }}
          >
            {isConnected ? "Reconnect" : "Connect"}
          </button>
        </div>
      </div>
    </aside>
  );
}
