import { useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, Zap, Film, UserRound, Box, GitBranch, Activity,
  ChevronDown, ArrowRight, Check, Star, Terminal, Wand2,
  Layers, Palette, Play, Shield, Clock, Globe
} from "lucide-react";

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

const FEATURES = [
  {
    icon: Wand2,
    color: "#4F8CFF",
    title: "Claude AI Magic Bar",
    desc: "Type anything in plain English — 'blur the face', 'go cinematic', 'switch to color'. Claude maps it to the exact Resolve command instantly.",
  },
  {
    icon: Film,
    color: "#A855F7",
    title: "Higgsfield AI Reels",
    desc: "Full pipeline: Soul 2.0 character lock → NanoBanana 2 scene generation → Claude Vision frame selection → Seedance 2.0 animation. One click.",
  },
  {
    icon: UserRound,
    color: "#EC4899",
    title: "Face Swap",
    desc: "Powered by FaceFusion. Set your source face, target video, and hit run. Dispatched to your local machine — no cloud uploads.",
  },
  {
    icon: Box,
    color: "#F59E0B",
    title: "Blender 3D Control",
    desc: "Add meshes, apply materials, set up light rigs, and render — all from the same dashboard. Magic Bar works for Blender too.",
  },
  {
    icon: GitBranch,
    color: "#22C55E",
    title: "Pipeline Studio",
    desc: "Remotion renders flow into an AI watcher, Claude Vision analyzes frames, color grades apply automatically, then Resolve imports the result.",
  },
  {
    icon: Activity,
    color: "#F97316",
    title: "Analytics & History",
    desc: "Every command logged. See your most-used scripts, success rates, and recent activity. Know exactly what your team ran and when.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Install the bridge",
    desc: "Run one Python file on your Mac or PC. It connects your local DaVinci Resolve to the web dashboard in under 2 minutes.",
    color: "#4F8CFF",
  },
  {
    step: "02",
    title: "Connect via ngrok",
    desc: "Expose the bridge with ngrok and paste the URL into Settings. Your dashboard goes green. That's it — you're live.",
    color: "#A855F7",
  },
  {
    step: "03",
    title: "Type, click, create",
    desc: "Use the Magic Bar for natural language commands, click Quick Actions for one-tap scripts, or run a full AI reel pipeline in seconds.",
    color: "#22C55E",
  },
];

const PLANS = [
  {
    name: "Starter",
    price: 29,
    desc: "Everything you need to control Resolve with AI.",
    color: "#4F8CFF",
    features: [
      "Live Control dashboard",
      "Fusion, Color, Edit, Audio contexts",
      "Claude AI Magic Bar (100 queries/mo)",
      "Quick Action script library",
      "Command history & analytics",
      "Email support",
    ],
    cta: "Start free trial",
    popular: false,
  },
  {
    name: "Pro",
    price: 79,
    desc: "The full creative AI stack for serious editors.",
    color: "#A855F7",
    features: [
      "Everything in Starter",
      "Higgsfield AI Reel pipeline",
      "Face Swap via FaceFusion",
      "Blender 3D context",
      "Pipeline Studio + job queue",
      "Unlimited Magic Bar queries",
      "GitHub Skills auto-sync",
      "Priority support",
    ],
    cta: "Start free trial",
    popular: true,
  },
  {
    name: "Studio",
    price: 199,
    desc: "For post-production teams that move fast.",
    color: "#22C55E",
    features: [
      "Everything in Pro",
      "Up to 5 seats",
      "Custom script library",
      "GitHub webhook auto-deploy",
      "Team analytics dashboard",
      "1:1 onboarding call",
      "Slack support channel",
    ],
    cta: "Contact us",
    popular: false,
  },
];

const FAQS = [
  {
    q: "Does this work on Windows and Mac?",
    a: "Yes. The bridge script and Resolve scripting API work on both. Blender and FaceFusion also support both platforms.",
  },
  {
    q: "Do I need any coding experience?",
    a: "No. You copy one command to install dependencies, run one Python file, and paste a URL. That's the full setup.",
  },
  {
    q: "Is my video footage uploaded anywhere?",
    a: "Never. All commands run on your local machine. The web dashboard only sends intent instructions — your files stay on your drive.",
  },
  {
    q: "What version of DaVinci Resolve do I need?",
    a: "Resolve 17 or newer. Both the free and Studio editions work — the scripting API is available in both.",
  },
  {
    q: "How does the Higgsfield pipeline work?",
    a: "You write a creative brief (hook, mid, close, character description). The pipeline generates a character DNA with Soul 2.0, renders 4 full scenes with NanoBanana 2, picks the best frame with Claude Vision, then animates the full 9-second reel with Seedance 2.0.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. No contracts, no commitments. Cancel from your account settings. You keep access until the end of your billing period.",
  },
];

const STATS = [
  { value: "< 2 min", label: "setup time" },
  { value: "5 AI tools", label: "in one dashboard" },
  { value: "0 uploads", label: "footage stays local" },
  { value: "100%", label: "money-back guarantee" },
];

function Navbar() {
  const [, navigate] = useLocation();
  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 md:px-12 h-16 border-b"
      style={{
        backgroundColor: "rgba(11,15,23,0.85)",
        backdropFilter: "blur(16px)",
        borderColor: "rgba(255,255,255,0.06)",
      }}
    >
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <span className="font-bold text-sm tracking-tight text-white">Resolve Bridge</span>
        <span
          className="text-[9px] font-mono px-1.5 py-0.5 rounded ml-1"
          style={{
            backgroundColor: "rgba(79,140,255,0.15)",
            color: "#6AA6FF",
            border: "1px solid rgba(79,140,255,0.25)",
          }}
        >
          APEX
        </span>
      </div>

      <nav className="hidden md:flex items-center gap-7">
        {NAV_LINKS.map((l) => (
          <a
            key={l.label}
            href={l.href}
            className="text-sm transition-colors"
            style={{ color: "rgba(255,255,255,0.50)" }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.90)")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.50)")}
          >
            {l.label}
          </a>
        ))}
      </nav>

      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("/")}
          className="hidden md:block text-sm px-4 py-1.5 rounded-lg transition-all"
          style={{ color: "rgba(255,255,255,0.60)", border: "1px solid rgba(255,255,255,0.10)" }}
        >
          Sign in
        </button>
        <a
          href="#pricing"
          className="text-sm px-4 py-1.5 rounded-lg font-semibold transition-all"
          style={{
            background: "linear-gradient(135deg,#4F8CFF,#6AA6FF)",
            color: "#fff",
            boxShadow: "0 0 20px rgba(79,140,255,0.3)",
          }}
        >
          Start free trial
        </a>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative pt-32 pb-24 px-6 text-center overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(79,140,255,0.18) 0%, transparent 70%)",
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="max-w-4xl mx-auto"
      >
        <div
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium mb-6"
          style={{
            backgroundColor: "rgba(79,140,255,0.10)",
            border: "1px solid rgba(79,140,255,0.20)",
            color: "#6AA6FF",
          }}
        >
          <Zap className="w-3 h-3" />
          Powered by Claude AI · Higgsfield · FaceFusion · DaVinci Resolve
        </div>

        <h1 className="text-5xl md:text-7xl font-black tracking-tight leading-[1.05] mb-6 text-white">
          Control Resolve{" "}
          <span
            style={{
              background: "linear-gradient(135deg,#4F8CFF,#A855F7)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            with AI.
          </span>
          <br />
          Generate reels.
          <br />
          Ship faster.
        </h1>

        <p
          className="text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed"
          style={{ color: "rgba(255,255,255,0.55)" }}
        >
          One dashboard to control DaVinci Resolve in plain English, run Higgsfield AI reel pipelines,
          do face swaps, and automate 3D in Blender — all without leaving your browser.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <a
            href="#pricing"
            className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-base font-bold transition-all"
            style={{
              background: "linear-gradient(135deg,#4F8CFF,#6AA6FF)",
              color: "#fff",
              boxShadow: "0 0 30px rgba(79,140,255,0.35)",
            }}
          >
            Start free — 7 days <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href="#how-it-works"
            className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-base font-medium transition-all"
            style={{
              backgroundColor: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.10)",
              color: "rgba(255,255,255,0.80)",
            }}
          >
            <Play className="w-4 h-4" /> See how it works
          </a>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.3 }}
        className="mt-16 max-w-5xl mx-auto rounded-2xl overflow-hidden"
        style={{
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 40px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04)",
        }}
      >
        <div
          className="h-8 flex items-center gap-1.5 px-4"
          style={{ backgroundColor: "rgba(15,22,35,0.95)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}
        >
          {["#EF4444", "#EAB308", "#22C55E"].map((c) => (
            <div key={c} className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c }} />
          ))}
          <span className="ml-3 text-[11px] font-mono" style={{ color: "rgba(255,255,255,0.25)" }}>
            resolve-bridge.replit.app — Live Control
          </span>
        </div>

        <div
          className="p-8 text-left"
          style={{ backgroundColor: "rgba(11,15,23,0.98)" }}
        >
          <div
            className="rounded-xl p-5 mb-4"
            style={{
              backgroundColor: "rgba(79,140,255,0.06)",
              border: "1px solid rgba(79,140,255,0.20)",
            }}
          >
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4" style={{ color: "#6AA6FF" }} />
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.40)" }}>
                Magic Bar — Claude AI
              </span>
            </div>
            <div
              className="flex items-center gap-3 rounded-lg px-4 py-3"
              style={{ backgroundColor: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              <Terminal className="w-4 h-4 shrink-0" style={{ color: "#6AA6FF" }} />
              <span className="text-sm font-mono" style={{ color: "rgba(255,255,255,0.70)" }}>
                blur the face and switch to cinematic color grade
              </span>
              <div
                className="ml-auto w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ background: "linear-gradient(135deg,#4F8CFF,#6AA6FF)" }}
              >
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </div>
            <p className="text-xs mt-2 pl-1" style={{ color: "#6AA6FF" }}>
              ✦ Applied AI Magic Mask blur · switched Resolve to Color page · loaded cinematic LUT
            </p>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {[
              { label: "Add Circle Blur", ctx: "Fusion" },
              { label: "Beauty Mode", ctx: "Fusion" },
              { label: "Cinematic LUT", ctx: "Color" },
              { label: "AI Reel Pipeline", ctx: "Higgsfield" },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl p-3 text-center"
                style={{
                  backgroundColor: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <div
                  className="w-8 h-8 rounded-lg mx-auto mb-2 flex items-center justify-center"
                  style={{ backgroundColor: "rgba(79,140,255,0.10)" }}
                >
                  <Wand2 className="w-4 h-4" style={{ color: "#6AA6FF" }} />
                </div>
                <p className="text-xs font-medium text-white">{s.label}</p>
                <p className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>{s.ctx}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}

function Stats() {
  return (
    <section
      className="py-12 border-y"
      style={{ borderColor: "rgba(255,255,255,0.06)", backgroundColor: "rgba(15,22,35,0.5)" }}
    >
      <div className="max-w-4xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8">
        {STATS.map((s) => (
          <div key={s.label} className="text-center">
            <p className="text-3xl font-black text-white mb-1">{s.value}</p>
            <p className="text-sm" style={{ color: "rgba(255,255,255,0.40)" }}>{s.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Features() {
  return (
    <section id="features" className="py-24 px-6">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-4xl md:text-5xl font-black text-white mb-4">
            Everything in one place
          </h2>
          <p className="text-lg" style={{ color: "rgba(255,255,255,0.45)" }}>
            Six powerful tools. One dashboard. Zero tab-switching.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.08 }}
              className="p-6 rounded-2xl"
              style={{
                backgroundColor: "rgba(15,22,35,0.8)",
                border: "1px solid rgba(255,255,255,0.07)",
                backdropFilter: "blur(12px)",
              }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center mb-4"
                style={{ backgroundColor: `${f.color}18`, border: `1px solid ${f.color}30` }}
              >
                <f.icon className="w-5 h-5" style={{ color: f.color }} />
              </div>
              <h3 className="text-base font-bold text-white mb-2">{f.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
                {f.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="py-24 px-6"
      style={{ backgroundColor: "rgba(15,22,35,0.5)" }}
    >
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-4xl md:text-5xl font-black text-white mb-4">
            Live in under 2 minutes
          </h2>
          <p className="text-lg" style={{ color: "rgba(255,255,255,0.45)" }}>
            No Docker, no configuration files, no developer needed.
          </p>
        </div>

        <div className="space-y-6">
          {HOW_IT_WORKS.map((s, i) => (
            <motion.div
              key={s.step}
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.1 }}
              className="flex gap-6 p-6 rounded-2xl"
              style={{
                backgroundColor: "rgba(15,22,35,0.9)",
                border: "1px solid rgba(255,255,255,0.07)",
              }}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 font-black text-lg"
                style={{ backgroundColor: `${s.color}18`, color: s.color, border: `1px solid ${s.color}30` }}
              >
                {s.step}
              </div>
              <div>
                <h3 className="text-base font-bold text-white mb-1">{s.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.50)" }}>
                  {s.desc}
                </p>
              </div>
            </motion.div>
          ))}
        </div>

        <div
          className="mt-8 p-5 rounded-2xl"
          style={{
            backgroundColor: "rgba(79,140,255,0.06)",
            border: "1px solid rgba(79,140,255,0.20)",
          }}
        >
          <p className="text-sm font-mono text-center" style={{ color: "rgba(255,255,255,0.55)" }}>
            <span style={{ color: "#22C55E" }}>#</span> Full setup command
          </p>
          <div
            className="mt-3 p-4 rounded-xl font-mono text-sm"
            style={{ backgroundColor: "rgba(0,0,0,0.4)", color: "#6AA6FF" }}
          >
            pip install flask flask-cors ultralytics numpy &amp;&amp; python local_bridge.py
          </div>
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="py-24 px-6">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-4xl md:text-5xl font-black text-white mb-4">
            Simple, honest pricing
          </h2>
          <p className="text-lg mb-3" style={{ color: "rgba(255,255,255,0.45)" }}>
            7-day free trial. No credit card required. Cancel anytime.
          </p>
          <div
            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full"
            style={{
              backgroundColor: "rgba(34,197,94,0.10)",
              border: "1px solid rgba(34,197,94,0.25)",
              color: "#22C55E",
            }}
          >
            <Shield className="w-3 h-3" /> 30-day money-back guarantee
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {PLANS.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.1 }}
              className="relative p-7 rounded-2xl flex flex-col"
              style={{
                backgroundColor: plan.popular ? "rgba(168,85,247,0.06)" : "rgba(15,22,35,0.8)",
                border: plan.popular
                  ? "1px solid rgba(168,85,247,0.35)"
                  : "1px solid rgba(255,255,255,0.07)",
                boxShadow: plan.popular ? "0 0 40px rgba(168,85,247,0.12)" : "none",
              }}
            >
              {plan.popular && (
                <div
                  className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5"
                  style={{
                    background: "linear-gradient(135deg,#A855F7,#6AA6FF)",
                    color: "#fff",
                  }}
                >
                  <Star className="w-3 h-3 fill-white" /> Most Popular
                </div>
              )}

              <div className="mb-6">
                <p
                  className="text-xs font-semibold uppercase tracking-widest mb-3"
                  style={{ color: plan.color }}
                >
                  {plan.name}
                </p>
                <div className="flex items-end gap-1 mb-2">
                  <span className="text-4xl font-black text-white">${plan.price}</span>
                  <span className="text-sm mb-1.5" style={{ color: "rgba(255,255,255,0.40)" }}>/mo</span>
                </div>
                <p className="text-sm" style={{ color: "rgba(255,255,255,0.45)" }}>{plan.desc}</p>
              </div>

              <ul className="space-y-2.5 flex-1 mb-7">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm">
                    <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: plan.color }} />
                    <span style={{ color: "rgba(255,255,255,0.70)" }}>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                className="w-full py-3 rounded-xl text-sm font-bold transition-all"
                style={
                  plan.popular
                    ? {
                        background: "linear-gradient(135deg,#A855F7,#6AA6FF)",
                        color: "#fff",
                        boxShadow: "0 0 20px rgba(168,85,247,0.25)",
                      }
                    : {
                        backgroundColor: "rgba(255,255,255,0.07)",
                        border: "1px solid rgba(255,255,255,0.12)",
                        color: "rgba(255,255,255,0.80)",
                      }
                }
              >
                {plan.cta}
              </button>
            </motion.div>
          ))}
        </div>

        <div
          className="mt-8 p-6 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4"
          style={{
            backgroundColor: "rgba(15,22,35,0.8)",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <div>
            <p className="font-bold text-white mb-0.5">Lifetime Pro — $699 one-time</p>
            <p className="text-sm" style={{ color: "rgba(255,255,255,0.45)" }}>
              Pay once, use forever. Includes all future Pro features. Limited availability.
            </p>
          </div>
          <button
            className="shrink-0 px-6 py-2.5 rounded-xl text-sm font-bold transition-all"
            style={{
              backgroundColor: "rgba(255,255,255,0.07)",
              border: "1px solid rgba(255,255,255,0.15)",
              color: "rgba(255,255,255,0.80)",
            }}
          >
            Get Lifetime Deal →
          </button>
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section
      id="faq"
      className="py-24 px-6"
      style={{ backgroundColor: "rgba(15,22,35,0.5)" }}
    >
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-4xl md:text-5xl font-black text-white mb-4">
            Common questions
          </h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((faq, i) => (
            <div
              key={i}
              className="rounded-xl overflow-hidden"
              style={{
                backgroundColor: "rgba(15,22,35,0.9)",
                border: open === i ? "1px solid rgba(79,140,255,0.25)" : "1px solid rgba(255,255,255,0.07)",
              }}
            >
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="w-full flex items-center justify-between px-5 py-4 text-left"
              >
                <span className="text-sm font-semibold text-white pr-4">{faq.q}</span>
                <ChevronDown
                  className="w-4 h-4 shrink-0 transition-transform"
                  style={{
                    color: "rgba(255,255,255,0.40)",
                    transform: open === i ? "rotate(180deg)" : "rotate(0deg)",
                  }}
                />
              </button>
              <AnimatePresence>
                {open === i && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <p
                      className="px-5 pb-5 text-sm leading-relaxed"
                      style={{ color: "rgba(255,255,255,0.55)" }}
                    >
                      {faq.a}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section className="py-24 px-6 text-center">
      <div className="max-w-3xl mx-auto">
        <div
          className="p-12 rounded-3xl relative overflow-hidden"
          style={{
            background: "linear-gradient(135deg, rgba(79,140,255,0.12), rgba(168,85,247,0.12))",
            border: "1px solid rgba(79,140,255,0.20)",
          }}
        >
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "radial-gradient(ellipse 60% 60% at 50% 50%, rgba(79,140,255,0.10) 0%, transparent 70%)",
            }}
          />
          <Sparkles className="w-10 h-10 mx-auto mb-4" style={{ color: "#6AA6FF" }} />
          <h2 className="text-4xl md:text-5xl font-black text-white mb-4">
            Start building faster today
          </h2>
          <p className="text-lg mb-8" style={{ color: "rgba(255,255,255,0.55)" }}>
            7-day free trial. No credit card. Cancel anytime.
            <br />
            Setup takes under 2 minutes.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href="#pricing"
              className="flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base font-bold transition-all"
              style={{
                background: "linear-gradient(135deg,#4F8CFF,#6AA6FF)",
                color: "#fff",
                boxShadow: "0 0 30px rgba(79,140,255,0.35)",
              }}
            >
              Start free trial <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="mailto:hello@resolvebridge.com"
              className="flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base font-medium transition-all"
              style={{
                backgroundColor: "rgba(255,255,255,0.07)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "rgba(255,255,255,0.80)",
              }}
            >
              <Globe className="w-4 h-4" /> Talk to us
            </a>
          </div>
          <p className="text-xs mt-5" style={{ color: "rgba(255,255,255,0.30)" }}>
            <Clock className="w-3 h-3 inline mr-1" />
            Average setup time: 90 seconds
          </p>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer
      className="py-10 px-6 border-t"
      style={{ borderColor: "rgba(255,255,255,0.06)", backgroundColor: "#0B0F17" }}
    >
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-bold text-sm text-white">Resolve Bridge</span>
        </div>
        <div className="flex items-center gap-6">
          {["Privacy", "Terms", "Contact", "Docs"].map((l) => (
            <a
              key={l}
              href="#"
              className="text-xs transition-colors"
              style={{ color: "rgba(255,255,255,0.35)" }}
            >
              {l}
            </a>
          ))}
        </div>
        <p className="text-xs" style={{ color: "rgba(255,255,255,0.25)" }}>
          © 2026 Resolve Bridge. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: "#0B0F17", color: "rgba(255,255,255,0.90)" }}
    >
      <Navbar />
      <Hero />
      <Stats />
      <Features />
      <HowItWorks />
      <Pricing />
      <FAQ />
      <FinalCTA />
      <Footer />
    </div>
  );
}
