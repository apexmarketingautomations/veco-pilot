import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { TopBar } from "@/components/app-shell/top-bar";
import { CommandRail } from "@/components/app-shell/command-rail";
import { InspectorPanel } from "@/components/app-shell/inspector-panel";
import Dashboard from "@/pages/dashboard";
import PipelinePage from "@/pages/pipeline";
import GithubSkillsPage from "@/pages/github-skills";
import FaceSwapPage from "@/pages/face-swap";
import NotFound from "@/pages/not-found";
import AnalyticsPage from "@/pages/analytics";
import SettingsPage from "@/pages/settings";
import ResolveOpsPage from "@/pages/resolve-ops";
import TestsPage from "@/pages/tests";
import HiggsFieldPage from "@/pages/higgsfield";
import LandingPage from "@/pages/landing";
import PricingPage from "@/pages/pricing";
import { useBridgeStore } from "@/lib/bridge-store";

function AnimatedRoute({ component: Component }: { component: React.ComponentType }) {
  return (
    <motion.div
      className="flex-1 min-w-0 min-h-0 overflow-hidden"
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
    >
      <Component />
    </motion.div>
  );
}

function AppRouter() {
  const [location] = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Switch key={location} location={location}>
        <Route path="/" component={() => <AnimatedRoute component={Dashboard} />} />
        <Route path="/pipeline" component={() => <AnimatedRoute component={PipelinePage} />} />
        <Route path="/skills" component={() => <AnimatedRoute component={GithubSkillsPage} />} />
        <Route path="/face-swap" component={() => <AnimatedRoute component={FaceSwapPage} />} />
        <Route path="/resolve-ops" component={() => <AnimatedRoute component={ResolveOpsPage} />} />
        <Route path="/analytics" component={() => <AnimatedRoute component={AnalyticsPage} />} />
        <Route path="/tests" component={() => <AnimatedRoute component={TestsPage} />} />
        <Route path="/higgsfield" component={() => <AnimatedRoute component={HiggsFieldPage} />} />
        <Route path="/settings" component={() => <AnimatedRoute component={SettingsPage} />} />
        <Route component={() => <AnimatedRoute component={NotFound} />} />
      </Switch>
    </AnimatePresence>
  );
}

function AppShell() {
  const initialize = useBridgeStore((s) => s.initialize);

  useEffect(() => {
    initialize();
  }, []);

  return (
    <div
      className="flex flex-col h-screen overflow-hidden"
      style={{ backgroundColor: "#0B0F17", color: "rgba(255,255,255,0.92)" }}
    >
      <TopBar />
      <div className="flex flex-1 min-h-0">
        <CommandRail />
        <AppRouter />
        <InspectorPanel />
      </div>
    </div>
  );
}

function App() {
  const [location] = useLocation();

  const isMarketingRoute =
    location === "/landing" || location === "/pricing";

  return (
    <QueryClientProvider client={queryClient}>
      <Toaster />
      {isMarketingRoute ? (
        <Switch>
          <Route path="/landing" component={LandingPage} />
          <Route path="/pricing" component={PricingPage} />
        </Switch>
      ) : (
        <AppShell />
      )}
    </QueryClientProvider>
  );
}

export default App;
