import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import Dashboard from "@/pages/dashboard";
import PipelinePage from "@/pages/pipeline";
import GithubSkillsPage from "@/pages/github-skills";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/pipeline" component={PipelinePage} />
      <Route path="/skills" component={GithubSkillsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <AppShell />
    </QueryClientProvider>
  );
}

function AppShell() {
  return (
    <div className="flex flex-col h-screen bg-background text-foreground overflow-hidden">
      <Router />
    </div>
  );
}

export default App;
