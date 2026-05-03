#!/usr/bin/env python3
"""
DaVinci Resolve AI Panel
Run from DaVinci Resolve → Workspace → Scripts, or directly:
    python3 panel.py

Two modes:
  Execute mode — Claude just does it, fast and direct.
  Guide mode   — Claude walks you through every step, explains what's happening,
                 and gives manual click instructions for things the API can't do.
"""

import os
import sys
import threading
import tkinter as tk
from tkinter import scrolledtext, messagebox, simpledialog
import queue

_THIS_DIR = os.path.dirname(os.path.abspath(__file__))
if _THIS_DIR not in sys.path:
    sys.path.insert(0, _THIS_DIR)

from agent import ResolveAgent
from job import PipelineJob
from schema import Mode

# ── Theme ─────────────────────────────────────────────────────────────────────

BG         = "#1a1a1a"
BG_LIGHT   = "#252525"
BG_INPUT   = "#2a2a2a"
BG_GUIDE   = "#1e1a2a"   # subtle purple tint for TEACH mode
BG_COPILOT = "#1a1e28"   # subtle blue tint for CO_PILOT mode
FG         = "#e8e8e8"
FG_DIM     = "#888888"
ACCENT     = "#c8a96e"   # warm gold
ACCENT2    = "#5c9ecf"   # tool-call blue
ACCENT3    = "#a06ecf"   # guide mode purple
ERROR_RED  = "#e05c5c"
SUCCESS    = "#5ec87a"
STEP_COLOR = "#8ecf5e"   # green for step numbers
MANUAL_CLR = "#e8c46e"   # amber for manual instruction callouts

IS_MAC = sys.platform == "darwin"
FONT_MAIN  = ("SF Pro Text", 12)   if IS_MAC else ("Segoe UI", 11)
FONT_MONO  = ("SF Mono", 11)       if IS_MAC else ("Consolas", 10)
FONT_TITLE = ("SF Pro Display", 13, "bold") if IS_MAC else ("Segoe UI", 12, "bold")
FONT_SM    = ("SF Pro Text", 11)   if IS_MAC else ("Segoe UI", 10)


# ── Tutorial definitions ──────────────────────────────────────────────────────

TUTORIALS = [
    {
        "label": "Color grade walkthrough",
        "prompt": (
            "Walk me through the full color grading workflow in DaVinci Resolve step by step. "
            "Check my current timeline first, then explain every stage — from the Color page layout, "
            "to adding nodes, using scopes, and applying a LUT. Do what you can automatically "
            "and tell me exactly where to click for the rest."
        ),
    },
    {
        "label": "How to export / render",
        "prompt": (
            "Walk me through exporting my video from DaVinci Resolve. "
            "Add my current timeline to the render queue, then explain every setting "
            "I need to know about on the Deliver page — format, codec, resolution, "
            "file naming, and where to find the output. Start the render when ready."
        ),
    },
    {
        "label": "Organize my media pool",
        "prompt": (
            "Walk me through organizing my Media Pool. Check what's in it right now, "
            "explain the best practice folder/bin structure for a short-form social media project, "
            "and tell me step by step how to create bins and move clips manually in Resolve."
        ),
    },
    {
        "label": "Teach me markers",
        "prompt": (
            "Teach me how to use markers in DaVinci Resolve. Check my timeline, "
            "add a few example markers at different positions with different colors, "
            "and explain what each color convention means and how markers help in a real editing workflow."
        ),
    },
    {
        "label": "Speed ramp tutorial",
        "prompt": (
            "Walk me through doing a speed ramp in DaVinci Resolve. "
            "Check what clips I have on the timeline, then explain both: "
            "1) How to set a fixed clip speed (which you can do automatically), and "
            "2) How to do a smooth speed ramp with keyframes manually in the Inspector — "
            "give me the exact click path."
        ),
    },
    {
        "label": "Audio mixing basics",
        "prompt": (
            "Teach me how to mix audio in DaVinci Resolve. Check my timeline first, "
            "then walk me through the Fairlight page — the mixer, EQ, compressor, "
            "and how to set levels. Give me exact steps for everything since audio "
            "mixing has to be done manually."
        ),
    },
    {
        "label": "Explain my timeline",
        "prompt": (
            "Look at my current timeline and explain what I'm looking at. "
            "Tell me: what clips are there, how long the project is, what tracks exist, "
            "and give me honest feedback on what a professional editor would notice or fix first. "
            "Speak plainly — I'm still learning."
        ),
    },
    {
        "label": "Add titles / text",
        "prompt": (
            "Walk me through adding titles and lower thirds to my video in DaVinci Resolve. "
            "Explain both the Edit page Titles panel and Fusion page for custom text. "
            "Give me the exact steps — I'll need to do this manually but explain every click."
        ),
    },
]


# ── Chat display widget ───────────────────────────────────────────────────────

class ChatDisplay(tk.Text):
    """Scrollable text widget with colour-tagged message rendering."""

    def __init__(self, parent, guide_mode: bool = False, **kwargs):
        bg = BG_GUIDE if guide_mode else BG
        super().__init__(
            parent,
            bg=bg,
            fg=FG,
            font=FONT_MAIN,
            wrap=tk.WORD,
            state=tk.DISABLED,
            relief=tk.FLAT,
            borderwidth=0,
            padx=14,
            pady=10,
            cursor="arrow",
            spacing1=2,
            spacing3=2,
            **kwargs,
        )
        self._configure_tags()

    def _configure_tags(self):
        self.tag_config("user_label",    foreground=ACCENT,    font=(FONT_MAIN[0], FONT_MAIN[1], "bold"))
        self.tag_config("user_text",     foreground=FG,        font=FONT_MAIN,  lmargin1=8, lmargin2=8)
        self.tag_config("ai_label",      foreground=ACCENT2,   font=(FONT_MAIN[0], FONT_MAIN[1], "bold"))
        self.tag_config("guide_label",   foreground=ACCENT3,   font=(FONT_MAIN[0], FONT_MAIN[1], "bold"))
        self.tag_config("ai_text",       foreground=FG,        font=FONT_MAIN,  lmargin1=8, lmargin2=8)
        self.tag_config("tool_call",     foreground=ACCENT,    font=FONT_MONO,  lmargin1=12, lmargin2=12)
        self.tag_config("tool_result",   foreground=SUCCESS,   font=FONT_MONO,  lmargin1=12, lmargin2=12)
        self.tag_config("error_text",    foreground=ERROR_RED, font=FONT_MAIN,  lmargin1=8, lmargin2=8)
        self.tag_config("separator",     foreground=BG_LIGHT)
        self.tag_config("dim",           foreground=FG_DIM,    font=(FONT_MAIN[0], FONT_MAIN[1] - 1))
        self.tag_config("manual_header", foreground=MANUAL_CLR, font=(FONT_MAIN[0], FONT_MAIN[1], "bold"), lmargin1=8)
        self.tag_config("step",          foreground=STEP_COLOR, font=(FONT_MAIN[0], FONT_MAIN[1], "bold"), lmargin1=8)

    def _write(self, text: str, tag: str) -> None:
        self.config(state=tk.NORMAL)
        self.insert(tk.END, text, tag)
        self.config(state=tk.DISABLED)
        self.see(tk.END)

    def append_user(self, text: str) -> None:
        self._write("\nYou\n", "user_label")
        self._write(text.strip() + "\n", "user_text")

    def begin_ai_turn(self, guide_mode: bool = False) -> None:
        label = "Guide AI" if guide_mode else "Resolve AI"
        tag   = "guide_label" if guide_mode else "ai_label"
        self._write(f"\n{label}\n", tag)

    def append_ai_delta(self, text: str) -> None:
        self._write(text, "ai_text")

    def append_tool_call(self, name: str, inputs: dict) -> None:
        import json
        pretty = json.dumps(inputs, indent=2) if inputs else ""
        label  = f"\n  ⚙  {name}"
        if pretty and pretty != "{}":
            label += f"\n{pretty}"
        label += "\n"
        self._write(label, "tool_call")

    def append_tool_result(self, result: str) -> None:
        self._write(f"  ↳ {result.strip()}\n", "tool_result")

    def append_error(self, msg: str) -> None:
        self._write(f"\n⚠  {msg}\n", "error_text")

    def append_separator(self) -> None:
        self._write("\n" + "─" * 52 + "\n", "separator")

    def append_system(self, msg: str) -> None:
        self._write(f"\n{msg}\n", "dim")


# ── Main panel ────────────────────────────────────────────────────────────────

class ResolvePanel:
    def __init__(self):
        self._agent: ResolveAgent | None = None
        self._busy:  bool        = False
        self._mode:  Mode        = Mode.AUTOPILOT
        self._job:   PipelineJob | None = None
        self._ui_queue: queue.Queue = queue.Queue()

        self._root = tk.Tk()
        self._root.title("Resolve AI")
        self._root.configure(bg=BG)
        self._root.geometry("600x780")
        self._root.minsize(440, 540)
        self._root.resizable(True, True)
        self._root.attributes("-topmost", True)

        self._build_ui()
        self._start_agent()
        self._root.after(100, self._poll_ui_queue)

    # ── UI build ──────────────────────────────────────────────────────────────

    def _build_ui(self):
        # ── Title bar ──────────────────────────────────────────────────────────
        self._title_frame = tk.Frame(self._root, bg=BG_LIGHT, pady=10)
        self._title_frame.pack(fill=tk.X)

        tk.Label(
            self._title_frame, text="  Resolve AI",
            bg=BG_LIGHT, fg=ACCENT, font=FONT_TITLE, anchor="w",
        ).pack(side=tk.LEFT, padx=10)

        self._status_dot = tk.Label(
            self._title_frame, text="●", bg=BG_LIGHT, fg=ERROR_RED, font=(FONT_MAIN[0], 10)
        )
        self._status_dot.pack(side=tk.RIGHT, padx=4)
        self._status_label = tk.Label(
            self._title_frame, text="Disconnected", bg=BG_LIGHT, fg=FG_DIM, font=FONT_MAIN
        )
        self._status_label.pack(side=tk.RIGHT, padx=4)

        tk.Button(
            self._title_frame, text="⚙",
            bg=BG_LIGHT, fg=FG_DIM,
            activebackground=BG_LIGHT, activeforeground=ACCENT,
            relief=tk.FLAT, font=(FONT_MAIN[0], 13),
            command=self._open_settings, cursor="hand2",
        ).pack(side=tk.RIGHT, padx=8)

        # ── Mode bar (3 modes) ────────────────────────────────────────────────
        self._mode_bar = tk.Frame(self._root, bg="#1e1e1e", pady=6)
        self._mode_bar.pack(fill=tk.X)

        tk.Label(
            self._mode_bar, text="Mode:", bg="#1e1e1e", fg=FG_DIM, font=FONT_SM,
        ).pack(side=tk.LEFT, padx=(12, 6))

        self._btn_autopilot = self._mode_btn("⚡  Autopilot", lambda: self._set_mode(Mode.AUTOPILOT))
        self._btn_autopilot.pack(side=tk.LEFT, padx=2)

        self._btn_copilot = self._mode_btn("🤝  Co-Pilot", lambda: self._set_mode(Mode.CO_PILOT))
        self._btn_copilot.pack(side=tk.LEFT, padx=2)

        self._btn_teach = self._mode_btn("📖  Teach", lambda: self._set_mode(Mode.TEACH))
        self._btn_teach.pack(side=tk.LEFT, padx=2)

        self._mode_desc = tk.Label(
            self._mode_bar, text="",
            bg="#1e1e1e", fg=FG_DIM, font=(FONT_SM[0], FONT_SM[1] - 1),
        )
        self._mode_desc.pack(side=tk.LEFT, padx=12)

        self._update_mode_ui()

        # ── Job state HUD ─────────────────────────────────────────────────────
        self._job_hud = tk.Frame(self._root, bg="#111418", pady=4)
        # packed/hidden dynamically in _update_job_hud()

        self._job_id_lbl = tk.Label(
            self._job_hud, text="", bg="#111418", fg=FG_DIM, font=FONT_MONO,
        )
        self._job_id_lbl.pack(side=tk.LEFT, padx=(10, 6))

        self._job_step_lbl = tk.Label(
            self._job_hud, text="", bg="#111418", fg=ACCENT, font=FONT_MONO,
        )
        self._job_step_lbl.pack(side=tk.LEFT, padx=4)

        self._job_tools_lbl = tk.Label(
            self._job_hud, text="", bg="#111418", fg=ACCENT2, font=FONT_MONO,
        )
        self._job_tools_lbl.pack(side=tk.LEFT, padx=4)

        self._job_fail_lbl = tk.Label(
            self._job_hud, text="", bg="#111418", fg=ERROR_RED, font=FONT_MONO,
        )
        self._job_fail_lbl.pack(side=tk.RIGHT, padx=(4, 10))

        # ── Chat area ──────────────────────────────────────────────────────────
        self._chat_frame = tk.Frame(self._root, bg=BG)
        self._chat_frame.pack(fill=tk.BOTH, expand=True)

        self._chat = ChatDisplay(self._chat_frame, guide_mode=False)
        scrollbar = tk.Scrollbar(self._chat_frame, command=self._chat.yview,
                                 bg=BG, troughcolor=BG)
        self._chat.configure(yscrollcommand=scrollbar.set)
        scrollbar.pack(side=tk.RIGHT, fill=tk.Y)
        self._chat.pack(fill=tk.BOTH, expand=True)

        # ── Tutorial panel (hidden by default, shown in guide mode) ───────────
        self._tutorial_frame = tk.Frame(self._root, bg="#1a1520", pady=8)
        # not packed yet — shown when guide mode activates

        tk.Label(
            self._tutorial_frame, text="  Guided Workflows",
            bg="#1a1520", fg=ACCENT3, font=(FONT_MAIN[0], FONT_MAIN[1], "bold"),
        ).pack(anchor="w", padx=12, pady=(0, 4))

        tut_grid = tk.Frame(self._tutorial_frame, bg="#1a1520")
        tut_grid.pack(fill=tk.X, padx=8)

        for i, t in enumerate(TUTORIALS):
            col = i % 2
            row = i // 2
            btn = tk.Button(
                tut_grid,
                text=t["label"],
                bg="#2a2035",
                fg=FG,
                activebackground=ACCENT3,
                activeforeground="#111",
                relief=tk.FLAT,
                font=FONT_SM,
                padx=10, pady=5,
                cursor="hand2",
                wraplength=200,
                justify="left",
                command=lambda p=t["prompt"]: self._quick_send(p),
            )
            btn.grid(row=row, column=col, padx=4, pady=3, sticky="ew")

        tut_grid.columnconfigure(0, weight=1)
        tut_grid.columnconfigure(1, weight=1)

        # ── Input area ─────────────────────────────────────────────────────────
        input_outer = tk.Frame(self._root, bg=BG_LIGHT, pady=10)
        input_outer.pack(fill=tk.X, side=tk.BOTTOM)

        self._input = tk.Text(
            input_outer,
            height=3,
            bg=BG_INPUT, fg=FG,
            insertbackground=ACCENT,
            relief=tk.FLAT,
            font=FONT_MAIN,
            padx=10, pady=8,
            wrap=tk.WORD,
        )
        self._input.pack(side=tk.LEFT, fill=tk.X, expand=True, padx=(12, 6), pady=2)
        self._input.bind("<Return>", self._on_enter)
        self._input.bind("<Shift-Return>", lambda e: None)

        self._send_btn = tk.Button(
            input_outer,
            text="Send",
            bg=ACCENT, fg="#1a1a1a",
            activebackground="#b09050", activeforeground="#1a1a1a",
            relief=tk.FLAT,
            font=(FONT_MAIN[0], FONT_MAIN[1], "bold"),
            padx=16, pady=8,
            command=self._send,
            cursor="hand2",
        )
        self._send_btn.pack(side=tk.RIGHT, padx=(0, 12), pady=2)

        # ── Quick actions (execute mode) ───────────────────────────────────────
        self._quick_frame = tk.Frame(self._root, bg=BG, pady=6)
        self._quick_frame.pack(fill=tk.X, side=tk.BOTTOM)

        quick_actions = [
            ("Timeline info",  "What's in my timeline?"),
            ("Project info",   "What project am I in and what are the settings?"),
            ("Clear chat",     None),
        ]
        for label, prompt in quick_actions:
            tk.Button(
                self._quick_frame,
                text=label,
                bg=BG_LIGHT, fg=FG_DIM,
                activebackground=BG_LIGHT, activeforeground=FG,
                relief=tk.FLAT,
                font=(FONT_MAIN[0], FONT_MAIN[1] - 1),
                padx=10, pady=4,
                cursor="hand2",
                command=(lambda p=prompt: self._quick_send(p)) if prompt else self._clear_chat,
            ).pack(side=tk.LEFT, padx=(8, 0))

        self._chat.append_system(
            "Type a prompt to control DaVinci Resolve with AI.\n"
            "Execute mode: 'Add a red marker at frame 500' • 'Switch to color page'\n"
            "Guide mode: 'Walk me through color grading' • 'Teach me how to export'"
        )

    # ── Mode buttons ──────────────────────────────────────────────────────────

    def _mode_btn(self, text: str, cmd) -> tk.Button:
        return tk.Button(
            self._mode_bar, text=text,
            bg="#2a2a2a", fg=FG_DIM,
            activebackground="#333333", activeforeground=FG,
            relief=tk.FLAT, font=FONT_SM,
            padx=10, pady=4,
            cursor="hand2",
            command=cmd,
        )

    def _set_mode(self, mode: Mode) -> None:
        if mode == self._mode:
            return
        self._mode = mode
        if self._agent:
            self._agent.set_mode(mode)
        self._update_mode_ui()
        self._rebuild_chat_bg()
        msgs = {
            Mode.AUTOPILOT: "Autopilot — Claude acts immediately, no commentary.",
            Mode.CO_PILOT:  "Co-Pilot — Claude acts but pauses at key decisions for your approval.",
            Mode.TEACH:     "Teach — Claude explains every step and gives exact click instructions.",
        }
        self._chat.append_system(msgs[mode])

    def _update_mode_ui(self):
        dim   = {"bg": "#2a2a2a", "fg": FG_DIM}
        hi_ap = {"bg": ACCENT,  "fg": "#111111"}
        hi_co = {"bg": ACCENT2, "fg": "#111111"}
        hi_te = {"bg": ACCENT3, "fg": "#111111"}

        self._btn_autopilot.configure(**(hi_ap if self._mode == Mode.AUTOPILOT else dim))
        self._btn_copilot.configure(**(hi_co if self._mode == Mode.CO_PILOT   else dim))
        self._btn_teach.configure(**(hi_te if self._mode == Mode.TEACH        else dim))

        descs = {
            Mode.AUTOPILOT: "Just does it — fast and direct.",
            Mode.CO_PILOT:  "Acts, then pauses at key steps for your approval.",
            Mode.TEACH:     "Explains every step • teaches manual clicks.",
        }
        self._mode_desc.configure(text=descs[self._mode])

        bg = {Mode.AUTOPILOT: BG, Mode.CO_PILOT: BG_COPILOT, Mode.TEACH: BG_GUIDE}[self._mode]
        self._root.configure(bg=bg)

        if self._mode == Mode.TEACH:
            self._tutorial_frame.pack(fill=tk.X, before=self._chat_frame)
            self._quick_frame.pack_forget()
        else:
            self._tutorial_frame.pack_forget()
            if not self._quick_frame.winfo_ismapped():
                self._quick_frame.pack(fill=tk.X, side=tk.BOTTOM)

    def _rebuild_chat_bg(self):
        bg = {Mode.AUTOPILOT: BG, Mode.CO_PILOT: BG_COPILOT, Mode.TEACH: BG_GUIDE}[self._mode]
        self._chat.configure(bg=bg)

    # ── Job HUD ───────────────────────────────────────────────────────────────

    def _update_job_hud(self, job: PipelineJob | None = None) -> None:
        if job is None or job.current_step is None or job.status.value == "COMPLETE":
            self._job_hud.pack_forget()
            return

        self._job_id_lbl.configure(text=f"job:{job.job_id}")
        self._job_step_lbl.configure(text=f"● {job.current_step}")

        tools_text = "  ".join(f"[{t}]" for t in job.active_tools) if job.active_tools else ""
        self._job_tools_lbl.configure(text=tools_text)

        fail_text = f"⚠ {len(job.failed_segments)}" if job.failed_segments else ""
        self._job_fail_lbl.configure(text=fail_text)

        if not self._job_hud.winfo_ismapped():
            self._job_hud.pack(fill=tk.X, after=self._mode_bar)

    # ── Agent init ────────────────────────────────────────────────────────────

    def _start_agent(self):
        def _init():
            try:
                agent     = ResolveAgent()
                connected = agent.is_resolve_connected()
                self._agent = agent
                self._ui_queue.put(("status", connected))
                if connected:
                    self._ui_queue.put(("system", "✓ Connected to DaVinci Resolve."))
                else:
                    self._ui_queue.put(("system", "DaVinci Resolve not detected. Open Resolve and retry."))
            except ValueError as e:
                self._ui_queue.put(("status", False))
                self._ui_queue.put(("api_key_missing", str(e)))
            except Exception as e:
                self._ui_queue.put(("status", False))
                self._ui_queue.put(("system", f"Init error: {e}"))

        threading.Thread(target=_init, daemon=True).start()

    # ── Input handling ────────────────────────────────────────────────────────

    def _on_enter(self, event):
        if event.state & 0x1:  # Shift held → newline
            return
        self._send()
        return "break"

    def _send(self):
        if self._busy:
            return
        text = self._input.get("1.0", tk.END).strip()
        if not text:
            return
        self._input.delete("1.0", tk.END)
        self._dispatch_message(text)

    def _quick_send(self, prompt: str):
        if self._busy:
            return
        self._dispatch_message(prompt)

    def _dispatch_message(self, text: str):
        if not self._agent:
            self._chat.append_error("Agent not ready yet. Please wait.")
            return

        self._chat.append_user(text)
        self._chat.begin_ai_turn(guide_mode=(self._mode == Mode.TEACH))
        self._set_busy(True)

        job = PipelineJob(mode=self._mode, prompt=text)
        self._job = job

        def _on_tool_start(name, inp):
            self._ui_queue.put(("tool_start", (name, inp)))
            self._ui_queue.put(("job_update", job))

        def _on_tool_done(name, res):
            self._ui_queue.put(("tool_done", (name, res)))
            self._ui_queue.put(("job_update", job))

        def _run():
            self._agent.process(
                user_message=text,
                on_text=lambda delta: self._ui_queue.put(("ai_delta", delta)),
                on_tool_start=_on_tool_start,
                on_tool_done=_on_tool_done,
                on_error=lambda msg: self._ui_queue.put(("error", msg)),
                job=job,
            )
            self._ui_queue.put(("job_update", job))
            self._ui_queue.put(("done", None))

        threading.Thread(target=_run, daemon=True).start()

    # ── UI queue polling ──────────────────────────────────────────────────────

    def _poll_ui_queue(self):
        try:
            while True:
                event_type, payload = self._ui_queue.get_nowait()
                if event_type == "ai_delta":
                    self._chat.append_ai_delta(payload)
                elif event_type == "tool_start":
                    name, inp = payload
                    self._chat.append_tool_call(name, inp)
                elif event_type == "tool_done":
                    _, result = payload
                    self._chat.append_tool_result(result)
                elif event_type == "error":
                    self._chat.append_error(payload)
                    self._set_busy(False)
                elif event_type == "done":
                    self._chat.append_ai_delta("\n")
                    self._chat.append_separator()
                    self._update_job_hud(None)
                    self._set_busy(False)
                elif event_type == "job_update":
                    self._update_job_hud(payload)
                elif event_type == "system":
                    self._chat.append_system(payload)
                elif event_type == "status":
                    self._update_status(payload)
                elif event_type == "api_key_missing":
                    self._prompt_api_key(payload)
        except queue.Empty:
            pass
        self._root.after(50, self._poll_ui_queue)

    # ── Status / settings ─────────────────────────────────────────────────────

    def _update_status(self, connected: bool):
        if connected:
            self._status_dot.config(fg=SUCCESS)
            self._status_label.config(text="Resolve connected")
        else:
            self._status_dot.config(fg=ERROR_RED)
            self._status_label.config(text="Resolve not found")

    def _set_busy(self, busy: bool):
        self._busy = busy
        state = tk.DISABLED if busy else tk.NORMAL
        self._send_btn.config(state=state, bg="#6a5020" if busy else ACCENT)
        self._input.config(state=state)

    def _open_settings(self):
        win = tk.Toplevel(self._root)
        win.title("Settings")
        win.configure(bg=BG)
        win.geometry("420x220")
        win.resizable(False, False)
        win.attributes("-topmost", True)

        tk.Label(win, text="Anthropic API Key", bg=BG, fg=FG,
                 font=FONT_MAIN, anchor="w").pack(fill=tk.X, padx=16, pady=(16, 4))

        current_key = os.environ.get("ANTHROPIC_API_KEY", "")
        masked      = ("*" * (len(current_key) - 6) + current_key[-6:]) if len(current_key) > 6 else current_key
        key_var     = tk.StringVar(value=masked)
        entry       = tk.Entry(win, textvariable=key_var, bg=BG_INPUT, fg=FG,
                               insertbackground=ACCENT, relief=tk.FLAT, font=FONT_MONO, show="")
        entry.pack(fill=tk.X, padx=16, pady=4, ipady=6)

        status_lbl = tk.Label(win, text="", bg=BG, fg=FG_DIM, font=FONT_MAIN)
        status_lbl.pack(pady=4)

        def _save():
            new_key = entry.get().strip()
            if new_key and "*" not in new_key:
                os.environ["ANTHROPIC_API_KEY"] = new_key
                self._agent = None
                self._start_agent()
                status_lbl.config(text="Key saved. Reconnecting…", fg=SUCCESS)
                self._root.after(1500, win.destroy)
            else:
                status_lbl.config(text="Paste your full API key above.", fg=ERROR_RED)

        def _reconnect():
            status_lbl.config(text="Reconnecting to Resolve…", fg=FG_DIM)
            if self._agent:
                connected = self._agent.is_resolve_connected()
                self._update_status(connected)
                msg = "Connected." if connected else "Resolve not detected."
                status_lbl.config(text=msg, fg=SUCCESS if connected else ERROR_RED)

        btn_frame = tk.Frame(win, bg=BG)
        btn_frame.pack(fill=tk.X, padx=16, pady=8)

        tk.Button(btn_frame, text="Save Key", bg=ACCENT, fg="#1a1a1a",
                  relief=tk.FLAT, font=(FONT_MAIN[0], FONT_MAIN[1], "bold"),
                  padx=12, pady=6, command=_save, cursor="hand2").pack(side=tk.LEFT, padx=(0, 8))

        tk.Button(btn_frame, text="Retry Resolve", bg=BG_LIGHT, fg=FG,
                  relief=tk.FLAT, font=FONT_MAIN, padx=12, pady=6,
                  command=_reconnect, cursor="hand2").pack(side=tk.LEFT)

    def _prompt_api_key(self, message: str):
        self._chat.append_error(message)
        self._chat.append_system("Open ⚙ Settings to add your Anthropic API key.")

    def _clear_chat(self):
        self._chat.config(state=tk.NORMAL)
        self._chat.delete("1.0", tk.END)
        self._chat.config(state=tk.DISABLED)
        if self._agent:
            self._agent.clear_history()
        self._chat.append_system("Chat cleared.")

    # ── Run ───────────────────────────────────────────────────────────────────

    def run(self):
        self._root.mainloop()


# ── Debug renderer (spec-aligned, usable without tkinter) ────────────────────

def render(job: PipelineJob) -> None:
    s = job.to_dict()
    print(f"JOB:    {s['job_id']}")
    print(f"MODE:   {s['mode']}")
    print(f"STATUS: {s['status']}")
    print(f"STEP:   {s['current_step']}")
    print(f"FAILED: {s['failed_segments']}")
    print(f"ASSETS: images={len(s['assets']['images'])}  "
          f"videos={len(s['assets']['videos'])}  "
          f"audio={len(s['assets']['audio'])}")
    if s["attempts"]:
        print(f"RETRIES: {s['attempts']}")


# ── Entry point ───────────────────────────────────────────────────────────────

if __name__ == "__main__":
    ResolvePanel().run()
