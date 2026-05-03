#!/usr/bin/env python3
"""
Resolve AI Pipeline Dashboard
==============================
Live monitoring UI for the autonomous video pipeline.
Shows job queue, status, progress, and real-time logs.

Run standalone:
    python3 dashboard.py
    python3 dashboard.py --watch ~/Desktop/AI_Incoming --output ~/Desktop/AI_Done
"""

import os
import sys
import time
import json
import queue
import threading
import argparse
import tkinter as tk
import tkinter.ttk as ttk
import tkinter.filedialog as fd
import tkinter.messagebox as mb
from pathlib import Path
from datetime import datetime

# ── Theme ──────────────────────────────────────────────────────────────────────
BG        = "#111111"
BG2       = "#1a1a1a"
BG3       = "#232323"
ACCENT    = "#c8a96e"   # gold
ACCENT2   = "#5c9ecf"   # blue
SUCCESS   = "#5ec87a"   # green
WARNING   = "#e8b84b"   # amber
ERROR     = "#e05c5c"   # red
FG        = "#e8e8e8"
FG_DIM    = "#888888"
FONT      = ("SF Pro Text", 12)
FONT_MONO = ("SF Mono", 11)
FONT_SM   = ("SF Pro Text", 11)
FONT_H    = ("SF Pro Text", 14, "bold")

STATUS_COLORS = {
    "pending":    FG_DIM,
    "extracting": ACCENT2,
    "analyzing":  ACCENT2,
    "importing":  ACCENT,
    "grading":    ACCENT,
    "rendering":  WARNING,
    "done":       SUCCESS,
    "error":      ERROR,
    "skipped":    FG_DIM,
}

STATUS_ICONS = {
    "pending":    "○",
    "extracting": "◐",
    "analyzing":  "◑",
    "importing":  "◕",
    "grading":    "●",
    "rendering":  "▶",
    "done":       "✓",
    "error":      "✗",
    "skipped":    "⊘",
}


class PipelineDashboard(tk.Tk):
    def __init__(self, watch_dir: str = None, output_dir: str = None,
                 config_path: str = None):
        super().__init__()

        self._watch_dir  = watch_dir
        self._output_dir = output_dir
        self._config_path = config_path
        self._watcher    = None
        self._watcher_thread = None
        self._ui_queue   = queue.Queue()
        self._running    = False
        self._job_rows   = {}   # filename → row_id in treeview

        self._build_ui()
        self._apply_theme()
        self.after(100, self._poll_ui)

    # ── UI Construction ───────────────────────────────────────────────────────

    def _build_ui(self):
        self.title("Resolve AI Pipeline")
        self.geometry("1100x720")
        self.minsize(800, 500)
        self.configure(bg=BG)

        # ── Header ────────────────────────────────────────────────────────────
        header = tk.Frame(self, bg=BG, pady=12, padx=16)
        header.pack(fill="x")

        tk.Label(header, text="⬡", font=("SF Pro Text", 22), fg=ACCENT, bg=BG).pack(side="left")
        tk.Label(header, text=" Resolve AI Pipeline", font=("SF Pro Text", 18, "bold"),
                 fg=FG, bg=BG).pack(side="left", padx=6)

        # Status dot
        self._status_dot = tk.Label(header, text="●", font=("SF Pro Text", 16),
                                    fg=FG_DIM, bg=BG)
        self._status_dot.pack(side="left", padx=8)
        self._status_label = tk.Label(header, text="Stopped", font=FONT_SM,
                                      fg=FG_DIM, bg=BG)
        self._status_label.pack(side="left")

        # Control buttons (right side)
        btn_frame = tk.Frame(header, bg=BG)
        btn_frame.pack(side="right")

        self._btn_start = self._btn(btn_frame, "▶  Start", self._start_watcher,
                                    bg=SUCCESS, fg="#111")
        self._btn_start.pack(side="left", padx=4)

        self._btn_stop = self._btn(btn_frame, "■  Stop", self._stop_watcher,
                                   bg=BG3, fg=FG)
        self._btn_stop.pack(side="left", padx=4)
        self._btn_stop.configure(state="disabled")

        self._btn_cfg = self._btn(btn_frame, "⚙  Config", self._open_config,
                                  bg=BG3, fg=FG)
        self._btn_cfg.pack(side="left", padx=4)

        sep = tk.Frame(self, bg="#333333", height=1)
        sep.pack(fill="x")

        # ── Folder strip ──────────────────────────────────────────────────────
        folder_strip = tk.Frame(self, bg=BG2, pady=8, padx=16)
        folder_strip.pack(fill="x")

        self._lbl_watch  = self._folder_label(folder_strip, "Watch :", self._watch_dir or "not set")
        self._lbl_output = self._folder_label(folder_strip, "Output:", self._output_dir or "not set")

        sep2 = tk.Frame(self, bg="#333333", height=1)
        sep2.pack(fill="x")

        # ── Main pane (job table + log) ───────────────────────────────────────
        pane = tk.PanedWindow(self, orient="vertical", bg="#333333",
                              sashrelief="flat", sashwidth=4)
        pane.pack(fill="both", expand=True)

        # Job table
        table_frame = tk.Frame(pane, bg=BG2)
        pane.add(table_frame, height=300)

        tk.Label(table_frame, text="JOB QUEUE", font=("SF Pro Text", 10, "bold"),
                 fg=FG_DIM, bg=BG2, pady=6, padx=12).pack(anchor="w")

        cols = ("Status", "File", "Quality", "Artifacts", "Grade", "Started", "Elapsed")
        self._tree = ttk.Treeview(table_frame, columns=cols, show="headings",
                                   selectmode="browse")
        widths = (90, 280, 100, 100, 120, 120, 90)
        for col, w in zip(cols, widths):
            self._tree.heading(col, text=col)
            self._tree.column(col, width=w, anchor="w")

        vsb = ttk.Scrollbar(table_frame, orient="vertical", command=self._tree.yview)
        self._tree.configure(yscrollcommand=vsb.set)
        vsb.pack(side="right", fill="y")
        self._tree.pack(fill="both", expand=True, padx=8, pady=(0, 8))

        # Context menu for job details
        self._ctx_menu = tk.Menu(self, tearoff=0, bg=BG3, fg=FG,
                                 activebackground=ACCENT, activeforeground="#111")
        self._ctx_menu.add_command(label="View QC Report", command=self._show_qc_report)
        self._tree.bind("<Button-2>", self._popup_menu)  # macOS right-click

        # Log panel
        log_frame = tk.Frame(pane, bg=BG)
        pane.add(log_frame, height=300)

        log_header = tk.Frame(log_frame, bg=BG2)
        log_header.pack(fill="x")
        tk.Label(log_header, text="LIVE LOG", font=("SF Pro Text", 10, "bold"),
                 fg=FG_DIM, bg=BG2, pady=6, padx=12).pack(side="left")
        self._btn(log_header, "Clear", self._clear_log, bg=BG3, fg=FG_DIM,
                  font=("SF Pro Text", 10)).pack(side="right", padx=8, pady=4)

        self._log = tk.Text(log_frame, bg=BG, fg=FG, font=FONT_MONO,
                            relief="flat", wrap="word", state="disabled",
                            padx=12, pady=8, insertbackground=FG,
                            selectbackground="#333")
        log_sb = ttk.Scrollbar(log_frame, orient="vertical", command=self._log.yview)
        self._log.configure(yscrollcommand=log_sb.set)
        log_sb.pack(side="right", fill="y")
        self._log.pack(fill="both", expand=True)

        # Log colour tags
        self._log.tag_config("INFO",  foreground=FG)
        self._log.tag_config("WARN",  foreground=WARNING)
        self._log.tag_config("ERROR", foreground=ERROR)
        self._log.tag_config("OK",    foreground=SUCCESS)
        self._log.tag_config("DIM",   foreground=FG_DIM)
        self._log.tag_config("HEAD",  foreground=ACCENT, font=("SF Mono", 11, "bold"))

        # ── Stats footer ──────────────────────────────────────────────────────
        footer = tk.Frame(self, bg=BG2, pady=6, padx=16)
        footer.pack(fill="x", side="bottom")

        self._lbl_stats = tk.Label(footer, text="No jobs yet.",
                                   font=FONT_SM, fg=FG_DIM, bg=BG2)
        self._lbl_stats.pack(side="left")

    # ── Helpers ───────────────────────────────────────────────────────────────

    def _btn(self, parent, text, cmd, bg=BG3, fg=FG, font=FONT_SM, **kw):
        b = tk.Button(parent, text=text, command=cmd,
                      bg=bg, fg=fg, font=font,
                      relief="flat", bd=0, padx=12, pady=6,
                      activebackground="#444", activeforeground=FG,
                      cursor="hand2", **kw)
        return b

    def _folder_label(self, parent, label: str, path: str):
        row = tk.Frame(parent, bg=BG2)
        row.pack(fill="x", pady=2)
        tk.Label(row, text=label, font=("SF Mono", 11, "bold"),
                 fg=FG_DIM, bg=BG2, width=9, anchor="e").pack(side="left")
        lbl = tk.Label(row, text=path or "not set",
                       font=("SF Mono", 11), fg=ACCENT2, bg=BG2, anchor="w")
        lbl.pack(side="left", padx=8)
        return lbl

    def _apply_theme(self):
        style = ttk.Style(self)
        style.theme_use("clam")
        style.configure("Treeview",
                         background=BG3, foreground=FG,
                         fieldbackground=BG3, rowheight=26,
                         font=FONT_SM)
        style.configure("Treeview.Heading",
                         background=BG2, foreground=FG_DIM,
                         font=("SF Pro Text", 10, "bold"), relief="flat")
        style.map("Treeview",
                  background=[("selected", "#2d4a6e")],
                  foreground=[("selected", FG)])
        style.configure("Vertical.TScrollbar",
                         background=BG3, troughcolor=BG, bordercolor=BG,
                         arrowcolor=FG_DIM)

    # ── Watcher control ───────────────────────────────────────────────────────

    def _start_watcher(self):
        if self._running:
            return

        # Lazy import to avoid circular issues if dashboard run standalone
        try:
            from watcher import Config, VideoWatcher, register_update_callback
        except ImportError as e:
            mb.showerror("Import Error", f"Could not import watcher.py:\n{e}")
            return

        if not os.environ.get("ANTHROPIC_API_KEY"):
            key = self._prompt_api_key()
            if not key:
                return
            os.environ["ANTHROPIC_API_KEY"] = key

        overrides = {}
        if self._watch_dir:
            overrides["watch_dir"]  = self._watch_dir
        if self._output_dir:
            overrides["output_dir"] = self._output_dir

        try:
            cfg = Config(self._config_path, overrides or None)
        except Exception as e:
            mb.showerror("Config Error", str(e))
            return

        # Update folder labels
        self._lbl_watch.configure(text=str(cfg.watch_dir))
        self._lbl_output.configure(text=str(cfg.output_dir))

        def on_update(msg: str):
            self._ui_queue.put(("log", msg))

        self._watcher = VideoWatcher(cfg, on_update=on_update)
        self._running = True

        self._btn_start.configure(state="disabled")
        self._btn_stop.configure(state="normal")
        self._set_status("Running", SUCCESS)
        self._append_log("Pipeline started.", "OK")

        def run():
            try:
                self._watcher.start()
            except Exception as e:
                self._ui_queue.put(("log", f"[ERROR] Watcher crashed: {e}"))
            finally:
                self._ui_queue.put(("stopped", None))

        self._watcher_thread = threading.Thread(target=run, daemon=True)
        self._watcher_thread.start()

        # Start periodic job table refresh
        self.after(1000, self._refresh_table)

    def _stop_watcher(self):
        if self._watcher:
            self._watcher.stop()
        self._running = False
        self._btn_start.configure(state="normal")
        self._btn_stop.configure(state="disabled")
        self._set_status("Stopped", FG_DIM)
        self._append_log("Pipeline stopped.", "WARN")

    def _set_status(self, text: str, color: str):
        self._status_dot.configure(fg=color)
        self._status_label.configure(text=text, fg=color)

    # ── Job table ─────────────────────────────────────────────────────────────

    def _refresh_table(self):
        if not self._running:
            return
        try:
            from watcher import get_jobs, JobStatus
            jobs = get_jobs()
            for filename, job in jobs.items():
                elapsed = ""
                if job.created_at:
                    secs = int((datetime.now() - job.created_at).total_seconds())
                    elapsed = f"{secs // 60}m {secs % 60}s"
                started = job.created_at.strftime("%H:%M:%S") if job.created_at else ""
                icon    = STATUS_ICONS.get(job.status, "?")
                values  = (
                    f"{icon}  {job.status.upper()}",
                    job.filename,
                    job.qc_report.get("overall_quality", "—"),
                    job.qc_report.get("artifact_severity", "—"),
                    job.qc_report.get("suggested_grade", "—"),
                    started,
                    elapsed,
                )
                if filename in self._job_rows:
                    self._tree.item(self._job_rows[filename], values=values)
                else:
                    row_id = self._tree.insert("", 0, values=values, tags=(job.status,))
                    self._job_rows[filename] = row_id

                # Apply row color
                color = STATUS_COLORS.get(job.status, FG)
                self._tree.tag_configure(job.status, foreground=color)

            # Update stats
            total  = len(jobs)
            done   = sum(1 for j in jobs.values() if j.status == "done")
            errors = sum(1 for j in jobs.values() if j.status == "error")
            active = sum(1 for j in jobs.values() if j.status not in ("done", "error", "skipped", "pending"))
            self._lbl_stats.configure(
                text=f"Total: {total}  |  Active: {active}  |  Done: {done}  |  Errors: {errors}"
            )
        except Exception:
            pass

        self.after(2000, self._refresh_table)

    # ── Log panel ─────────────────────────────────────────────────────────────

    def _append_log(self, msg: str, tag: str = "INFO"):
        self._log.configure(state="normal")
        ts = datetime.now().strftime("%H:%M:%S")

        # Detect tag from message content
        if not tag or tag == "INFO":
            if "[ERROR]" in msg or "ERROR" in msg:
                tag = "ERROR"
            elif "[WARN]" in msg or "⚠" in msg:
                tag = "WARN"
            elif "✓" in msg or "complete" in msg.lower():
                tag = "OK"
            elif "==" in msg:
                tag = "HEAD"
            else:
                tag = "INFO"

        self._log.insert("end", f"[{ts}] {msg}\n", tag)
        self._log.see("end")
        self._log.configure(state="disabled")

        # Keep log under 2000 lines
        lines = int(self._log.index("end-1c").split(".")[0])
        if lines > 2000:
            self._log.configure(state="normal")
            self._log.delete("1.0", f"{lines - 1800}.0")
            self._log.configure(state="disabled")

    def _clear_log(self):
        self._log.configure(state="normal")
        self._log.delete("1.0", "end")
        self._log.configure(state="disabled")

    # ── UI polling ────────────────────────────────────────────────────────────

    def _poll_ui(self):
        try:
            while True:
                event_type, data = self._ui_queue.get_nowait()
                if event_type == "log":
                    self._append_log(data)
                elif event_type == "stopped":
                    self._running = False
                    self._btn_start.configure(state="normal")
                    self._btn_stop.configure(state="disabled")
                    self._set_status("Stopped", FG_DIM)
        except queue.Empty:
            pass
        self.after(100, self._poll_ui)

    # ── Config dialog ─────────────────────────────────────────────────────────

    def _open_config(self):
        win = tk.Toplevel(self)
        win.title("Pipeline Configuration")
        win.configure(bg=BG)
        win.geometry("560x400")
        win.resizable(False, False)

        tk.Label(win, text="Pipeline Configuration", font=FONT_H, fg=ACCENT, bg=BG,
                 pady=12).pack()

        def folder_row(parent, label: str, default: str):
            row = tk.Frame(parent, bg=BG2)
            row.pack(fill="x", pady=3, padx=16)
            tk.Label(row, text=label, font=FONT_SM, fg=FG_DIM, bg=BG2, width=14,
                     anchor="w").pack(side="left")
            var = tk.StringVar(value=default or "")
            entry = tk.Entry(row, textvariable=var, bg=BG3, fg=FG, font=FONT_MONO,
                             relief="flat", insertbackground=FG, width=34)
            entry.pack(side="left", padx=6)
            def browse():
                d = fd.askdirectory(title=f"Select {label}")
                if d:
                    var.set(d)
            tk.Button(row, text="…", command=browse, bg=BG3, fg=FG, font=FONT_SM,
                      relief="flat", padx=6).pack(side="left")
            return var

        body = tk.Frame(win, bg=BG2, pady=12)
        body.pack(fill="both", expand=True, padx=16, pady=8)

        watch_var  = folder_row(body, "Watch Folder:", self._watch_dir or "")
        output_var = folder_row(body, "Output Folder:", self._output_dir or "")

        # API key row
        api_row = tk.Frame(body, bg=BG2)
        api_row.pack(fill="x", pady=3, padx=0)
        tk.Label(api_row, text="API Key:", font=FONT_SM, fg=FG_DIM, bg=BG2, width=14,
                 anchor="w").pack(side="left")
        api_var = tk.StringVar(value=os.environ.get("ANTHROPIC_API_KEY", ""))
        tk.Entry(api_row, textvariable=api_var, show="•", bg=BG3, fg=FG,
                 font=FONT_MONO, relief="flat", insertbackground=FG, width=40).pack(side="left", padx=6)

        def save_and_close():
            w = watch_var.get().strip()
            o = output_var.get().strip()
            k = api_var.get().strip()
            if w:
                self._watch_dir = w
                self._lbl_watch.configure(text=w)
            if o:
                self._output_dir = o
                self._lbl_output.configure(text=o)
            if k:
                os.environ["ANTHROPIC_API_KEY"] = k
            win.destroy()

        tk.Button(win, text="Save", command=save_and_close,
                  bg=ACCENT, fg="#111", font=FONT_SM, relief="flat",
                  padx=24, pady=8).pack(pady=16)

    # ── Context menu ──────────────────────────────────────────────────────────

    def _popup_menu(self, event):
        try:
            self._tree.selection_set(self._tree.identify_row(event.y))
            self._ctx_menu.tk_popup(event.x_root, event.y_root)
        finally:
            self._ctx_menu.grab_release()

    def _show_qc_report(self):
        sel = self._tree.selection()
        if not sel:
            return
        filename = self._tree.item(sel[0])["values"][1]
        try:
            from watcher import get_jobs
            job = get_jobs().get(filename)
            if not job or not job.qc_report:
                mb.showinfo("QC Report", "No QC data available yet.")
                return
            text = json.dumps(job.qc_report, indent=2)
            win = tk.Toplevel(self)
            win.title(f"QC Report — {filename}")
            win.configure(bg=BG)
            win.geometry("500x400")
            box = tk.Text(win, bg=BG3, fg=FG, font=FONT_MONO, relief="flat",
                          padx=12, pady=8, wrap="word")
            box.insert("end", text)
            box.configure(state="disabled")
            box.pack(fill="both", expand=True, padx=12, pady=12)
        except Exception as e:
            mb.showerror("Error", str(e))

    # ── API key prompt ────────────────────────────────────────────────────────

    def _prompt_api_key(self) -> str:
        win = tk.Toplevel(self)
        win.title("Anthropic API Key")
        win.configure(bg=BG)
        win.geometry("460x160")
        win.resizable(False, False)
        win.grab_set()

        tk.Label(win, text="Enter your Anthropic API Key", font=FONT_H,
                 fg=ACCENT, bg=BG, pady=12).pack()
        var = tk.StringVar()
        entry = tk.Entry(win, textvariable=var, show="•", bg=BG3, fg=FG,
                         font=FONT_MONO, relief="flat", insertbackground=FG, width=48)
        entry.pack(padx=20, pady=6)
        entry.focus()
        result = []

        def confirm(event=None):
            k = var.get().strip()
            if k:
                result.append(k)
            win.destroy()

        tk.Button(win, text="Confirm", command=confirm, bg=ACCENT, fg="#111",
                  font=FONT_SM, relief="flat", padx=20, pady=6).pack(pady=10)
        entry.bind("<Return>", confirm)
        win.wait_window()
        return result[0] if result else ""


# ─────────────────────────────────────────────────────────────────────────────
# CLI
# ─────────────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Resolve AI Pipeline Dashboard")
    parser.add_argument("--watch",  default=None, help="Watch folder")
    parser.add_argument("--output", default=None, help="Output folder")
    parser.add_argument("--config", default=None, help="Config JSON path")
    args = parser.parse_args()

    # Find config
    config_path = args.config
    if not config_path:
        here = Path(__file__).parent / "pipeline_config.json"
        if here.exists():
            config_path = str(here)

    app = PipelineDashboard(
        watch_dir=args.watch,
        output_dir=args.output,
        config_path=config_path,
    )
    app.mainloop()


if __name__ == "__main__":
    main()
