import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  Github,
  RefreshCw,
  Download,
  FileCode2,
  GitBranch,
  Loader2,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Zap,
  RotateCcw,
  Play,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────

interface GithubFile {
  name: string;
  path: string;
  type: "file" | "dir";
  size: number;
  download_url: string | null;
  html_url: string;
}

interface SyncResult {
  synced: string[];
  failed: string[];
  skipped: string[];
}

interface WebhookStatus {
  enabled: boolean;
  repo: string;
  events: string[];
  lastPing?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function fileIcon(name: string) {
  if (name.endsWith(".py"))   return <FileCode2 className="w-4 h-4 text-blue-400" />;
  if (name.endsWith(".json")) return <FileCode2 className="w-4 h-4 text-yellow-400" />;
  if (name.endsWith(".md"))   return <BookOpen className="w-4 h-4 text-zinc-400" />;
  return <FileCode2 className="w-4 h-4 text-zinc-400" />;
}

function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

// ── Skills Browser ─────────────────────────────────────────────────────────

function SkillsBrowser() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<GithubFile | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [loadingContent, setLoadingContent] = useState(false);

  const { data: files = [], isLoading, refetch, isError } = useQuery<GithubFile[]>({
    queryKey: ["/api/github/skills"],
    queryFn: () => fetch("/api/github/skills").then((r) => r.json()),
  });

  const syncAll = useMutation({
    mutationFn: (): Promise<SyncResult> =>
      apiRequest("POST", "/api/github/sync", {}).then((r) => r.json()),
    onSuccess: (data: SyncResult) => {
      toast({
        title: `Synced ${data.synced.length} files`,
        description: data.failed.length > 0
          ? `${data.failed.length} failed: ${data.failed.join(", ")}`
          : "All files up to date.",
      });
      qc.invalidateQueries({ queryKey: ["/api/github/skills"] });
    },
    onError: (err: any) =>
      toast({ title: "Sync failed", description: err.message, variant: "destructive" }),
  });

  const syncFile = useMutation({
    mutationFn: (path: string): Promise<SyncResult> =>
      apiRequest("POST", `/api/github/sync/${encodeURIComponent(path)}`, {}).then((r) => r.json()),
    onSuccess: (data: SyncResult, path: string) => {
      toast({ title: `Synced`, description: path });
    },
    onError: (err: any) =>
      toast({ title: "Sync failed", description: err.message, variant: "destructive" }),
  });

  async function loadContent(file: GithubFile) {
    setSelectedFile(file);
    setFileContent(null);
    if (!file.download_url) return;
    setLoadingContent(true);
    try {
      const resp = await fetch(`/api/github/file?path=${encodeURIComponent(file.path)}`);
      const data = await resp.json();
      setFileContent(data.content || "");
    } catch {
      setFileContent("Could not load file content.");
    } finally {
      setLoadingContent(false);
    }
  }

  const pythonFiles = files.filter((f) => f.type === "file" && f.name.endsWith(".py"));
  const otherFiles  = files.filter((f) => f.type === "file" && !f.name.endsWith(".py"));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4 h-full min-h-0">
      {/* File list */}
      <Card className="border-border bg-card flex flex-col min-h-0">
        <CardHeader className="pb-3 shrink-0">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Github className="w-4 h-4" />
              Repository Files
            </CardTitle>
            <div className="flex gap-1">
              <Button
                data-testid="button-refresh-skills"
                size="icon" variant="ghost" className="w-7 h-7"
                onClick={() => refetch()}
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </Button>
              <Button
                data-testid="button-sync-all"
                size="sm" variant="outline"
                className="h-7 text-xs gap-1"
                disabled={syncAll.isPending}
                onClick={() => syncAll.mutate()}
              >
                {syncAll.isPending
                  ? <Loader2 className="w-3 h-3 animate-spin" />
                  : <Download className="w-3 h-3" />}
                Sync All
              </Button>
            </div>
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="flex-1 p-0 min-h-0">
          <ScrollArea className="h-full">
            {isLoading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            )}
            {isError && (
              <div className="text-center py-8 text-muted-foreground">
                <AlertCircle className="w-6 h-6 mx-auto mb-2 text-red-400" />
                <p className="text-xs">Could not load repository files.</p>
              </div>
            )}
            {pythonFiles.length > 0 && (
              <>
                <div className="px-3 py-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Python Skills
                </div>
                {pythonFiles.map((file) => (
                  <button
                    key={file.path}
                    data-testid={`skill-file-${file.name}`}
                    onClick={() => loadContent(file)}
                    className={`
                      w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted/30 transition-colors
                      ${selectedFile?.path === file.path ? "bg-muted/50 border-l-2 border-l-orange-500" : ""}
                    `}
                  >
                    {fileIcon(file.name)}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-mono truncate">{file.name}</p>
                      <p className="text-[10px] text-muted-foreground">{fileSize(file.size)}</p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="w-6 h-6 opacity-0 group-hover:opacity-100 shrink-0"
                      onClick={(e) => { e.stopPropagation(); syncFile.mutate(file.path); }}
                    >
                      <Download className="w-3 h-3" />
                    </Button>
                  </button>
                ))}
              </>
            )}
            {otherFiles.length > 0 && (
              <>
                <div className="px-3 py-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Other Files
                </div>
                {otherFiles.map((file) => (
                  <button
                    key={file.path}
                    data-testid={`skill-file-${file.name}`}
                    onClick={() => loadContent(file)}
                    className={`
                      w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted/30 transition-colors
                      ${selectedFile?.path === file.path ? "bg-muted/50 border-l-2 border-l-orange-500" : ""}
                    `}
                  >
                    {fileIcon(file.name)}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-mono truncate">{file.name}</p>
                      <p className="text-[10px] text-muted-foreground">{fileSize(file.size)}</p>
                    </div>
                  </button>
                ))}
              </>
            )}
            {!isLoading && !isError && files.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <Github className="w-8 h-8 mx-auto mb-3 opacity-30" />
                <p className="text-sm">No files found.</p>
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* File viewer */}
      <Card className="border-border bg-card flex flex-col min-h-0">
        <CardHeader className="pb-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 min-w-0">
              <FileCode2 className="w-4 h-4 shrink-0" />
              <span className="font-mono truncate">
                {selectedFile ? selectedFile.name : "Select a file to preview"}
              </span>
            </CardTitle>
            {selectedFile && (
              <div className="flex gap-2 shrink-0">
                <Button
                  data-testid="button-sync-file"
                  size="sm" variant="outline" className="h-7 text-xs gap-1"
                  onClick={() => selectedFile && syncFile.mutate(selectedFile.path)}
                  disabled={syncFile.isPending}
                >
                  <Download className="w-3 h-3" />
                  Sync to Bridge
                </Button>
                <a
                  href={selectedFile.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button size="sm" variant="ghost" className="h-7 text-xs gap-1">
                    <Github className="w-3 h-3" />
                    GitHub
                  </Button>
                </a>
              </div>
            )}
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="flex-1 p-0 min-h-0">
          {!selectedFile && (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <FileCode2 className="w-10 h-10 mb-3 opacity-20" />
              <p className="text-sm">Select a file from the list to preview it</p>
              <p className="text-xs mt-1">Sync individual files or all at once to your bridge</p>
            </div>
          )}
          {selectedFile && loadingContent && (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {selectedFile && !loadingContent && fileContent !== null && (
            <ScrollArea className="h-full">
              <pre className="p-4 text-xs font-mono text-foreground/80 whitespace-pre-wrap leading-relaxed">
                {fileContent}
              </pre>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Webhook Panel ──────────────────────────────────────────────────────────

function WebhookPanel() {
  const { toast } = useToast();
  const { data: status } = useQuery<WebhookStatus>({
    queryKey: ["/api/github/webhook/status"],
    queryFn: () => fetch("/api/github/webhook/status").then((r) => r.json()),
    refetchInterval: 10000,
  });

  const webhookUrl = `${window.location.origin}/api/github/webhook`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Webhook setup */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Zap className="w-4 h-4 text-yellow-400" />
            GitHub Webhook
            <span className={`ml-auto w-2 h-2 rounded-full ${status?.enabled ? "bg-emerald-400 animate-pulse" : "bg-zinc-600"}`} />
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Webhook URL (copy into GitHub)</label>
            <div className="flex gap-2">
              <code className="flex-1 text-xs font-mono bg-muted/50 border border-border rounded px-3 py-2 break-all text-orange-400">
                {webhookUrl}
              </code>
              <Button
                data-testid="button-copy-webhook"
                size="sm" variant="outline" className="shrink-0"
                onClick={() => {
                  navigator.clipboard.writeText(webhookUrl);
                  toast({ title: "Copied to clipboard" });
                }}
              >
                Copy
              </Button>
            </div>
          </div>
          <div className="text-xs text-muted-foreground space-y-1 bg-muted/20 rounded-lg p-3">
            <p className="font-medium text-foreground">Setup in GitHub:</p>
            <p>1. Go to your repo → Settings → Webhooks</p>
            <p>2. Click <strong>Add webhook</strong></p>
            <p>3. Paste the URL above</p>
            <p>4. Set Content type: <code className="text-orange-400">application/json</code></p>
            <p>5. Set Secret: your STITCH_CALLBACK_SECRET</p>
            <p>6. Select events: <strong>Pushes</strong></p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-muted/20 rounded-lg p-3">
              <p className="text-muted-foreground">Repository</p>
              <p className="font-mono text-foreground mt-1">{status?.repo ?? "starkidzz8719/stitch-skills"}</p>
            </div>
            <div className="bg-muted/20 rounded-lg p-3">
              <p className="text-muted-foreground">Last Ping</p>
              <p className="font-mono text-foreground mt-1">{status?.lastPing ?? "—"}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* What happens on push */}
      <Card className="border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-blue-400" />
            On Push — What Happens
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { icon: <Download className="w-3.5 h-3.5 text-blue-400" />,  label: "Auto-sync", desc: "Latest .py files pulled from GitHub into attached_assets/" },
              { icon: <Play className="w-3.5 h-3.5 text-orange-400" />,    label: "Trigger pipeline", desc: "If commit message contains [pipeline], a render job is triggered" },
              { icon: <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />, label: "Reload skills", desc: "Script library refreshed so new intents are available in the dashboard" },
              { icon: <CheckCircle2 className="w-3.5 h-3.5 text-purple-400" />, label: "Deploy hook", desc: "Signals this Replit app to restart with latest code if changed" },
            ].map((item) => (
              <div key={item.label} className="flex gap-3">
                <div className="mt-0.5 shrink-0">{item.icon}</div>
                <div>
                  <p className="text-xs font-medium">{item.label}</p>
                  <p className="text-[10px] text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ── GitHub Skills Page ─────────────────────────────────────────────────────

export default function GithubSkillsPage() {
  const [tab, setTab] = useState<"skills" | "webhook">("skills");

  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-hidden">
      {/* Header */}
      <div className="shrink-0 p-4 md:p-6 pb-0">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-zinc-700 to-zinc-900 border border-zinc-600 flex items-center justify-center">
              <Github className="w-4 h-4 text-white" />
            </div>
            <h1 className="text-lg font-bold tracking-tight">GitHub Skills</h1>
            <Badge variant="outline" className="text-[10px] text-zinc-400 border-zinc-600/50 bg-zinc-800/30">
              starkidzz8719/stitch-skills
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground ml-10">
            Browse & sync Python skills from GitHub · Auto-sync on push · Webhook integration
          </p>

          {/* Tabs */}
          <div className="flex gap-1 mt-4 bg-muted/30 p-1 rounded-lg w-fit border border-border">
            {(["skills", "webhook"] as const).map((t) => (
              <button
                key={t}
                data-testid={`tab-${t}`}
                onClick={() => setTab(t)}
                className={`
                  px-4 py-1.5 rounded-md text-xs font-medium transition-all capitalize
                  ${tab === t ? "bg-background shadow-sm text-foreground ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}
                `}
              >
                {t === "skills" ? "Skills Browser" : "Webhook Setup"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 p-4 md:p-6">
        <div className="max-w-7xl mx-auto h-full">
          {tab === "skills"   && <SkillsBrowser />}
          {tab === "webhook"  && <WebhookPanel />}
        </div>
      </div>
    </div>
  );
}
