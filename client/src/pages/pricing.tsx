import { useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  Check, X, Sparkles, Star, Shield, Clock, ArrowRight, Zap, Globe
} from "lucide-react";

const PLANS = [
  {
    name: "Starter",
    price: 29,
    yearlyPrice: 24,
    desc: "For solo editors who want AI-powered Resolve control.",
    color: "#4F8CFF",
    popular: false,
    cta: "Start free trial",
    features: {
      "Live Control dashboard": true,
      "Fusion, Color, Edit, Audio contexts": true,
      "Blender 3D context": false,
      "Claude AI Magic Bar": "100 queries/mo",
      "Quick Action script library": true,
      "Custom script creation": false,
      "Higgsfield AI Reel pipeline": false,
      "Face Swap (FaceFusion)": false,
      "Pipeline Studio": false,
      "GitHub Skills auto-sync": false,
      "GitHub webhook integration": false,
      "Analytics dashboard": true,
      "Command history": true,
      "Team seats": "1 seat",
      "Support": "Email",
      "Onboarding call": false,
    },
  },
  {
    name: "Pro",
    price: 79,
    yearlyPrice: 66,
    desc: "The full creative AI stack for serious editors.",
    color: "#A855F7",
    popular: true,
    cta: "Start free trial",
    features: {
      "Live Control dashboard": true,
      "Fusion, Color, Edit, Audio contexts": true,
      "Blender 3D context": true,
      "Claude AI Magic Bar": "Unlimited",
      "Quick Action script library": true,
      "Custom script creation": true,
      "Higgsfield AI Reel pipeline": true,
      "Face Swap (FaceFusion)": true,
      "Pipeline Studio": true,
      "GitHub Skills auto-sync": true,
      "GitHub webhook integration": true,
      "Analytics dashboard": true,
      "Command history": true,
      "Team seats": "1 seat",
      "Support": "Priority email",
      "Onboarding call": false,
    },
  },
  {
    name: "Studio",
    price: 199,
    yearlyPrice: 166,
    desc: "For post-production teams that move fast together.",
    color: "#22C55E",
    popular: false,
    cta: "Contact us",
    features: {
      "Live Control dashboard": true,
      "Fusion, Color, Edit, Audio contexts": true,
      "Blender 3D context": true,
      "Claude AI Magic Bar": "Unlimited",
      "Quick Action script library": true,
      "Custom script creation": true,
      "Higgsfield AI Reel pipeline": true,
      "Face Swap (FaceFusion)": true,
      "Pipeline Studio": true,
      "GitHub Skills auto-sync": true,
      "GitHub webhook integration": true,
      "Analytics dashboard": true,
      "Command history": true,
      "Team seats": "Up to 5 seats",
      "Support": "Slack channel",
      "Onboarding call": "1:1 included",
    },
  },
];

const FEATURE_ROWS = [
  "Live Control dashboard",
  "Fusion, Color, Edit, Audio contexts",
  "Blender 3D context",
  "Claude AI Magic Bar",
  "Quick Action script library",
  "Custom script creation",
  "Higgsfield AI Reel pipeline",
  "Face Swap (FaceFusion)",
  "Pipeline Studio",
  "GitHub Skills auto-sync",
  "GitHub webhook integration",
  "Analytics dashboard",
  "Command history",
  "Team seats",
  "Support",
  "Onboarding call",
];

const ADDONS = [
  { name: "Lifetime Pro", price: "$699", desc: "Pay once, own forever. All future Pro features included.", badge: "Limited" },
  { name: "Setup Call", price: "$149", desc: "60-minute 1:1 session. We get you fully live and walk through every feature.", badge: null },
  { name: "Custom Script Pack", price: "$249", desc: "10 custom Resolve/Blender intents built to your exact workflow.", badge: null },
  { name: "Enterprise", price: "Custom", desc: "Unlimited seats, white-label, on-prem bridge, SLA. Let's talk.", badge: "Contact us" },
];

function FeatureValue({ value }: { value: true | false | string }) {
  if (value === true) return <Check className="w-4 h-4 mx-auto" style={{ color: "#22C55E" }} />;
  if (value === false) return <X className="w-4 h-4 mx-auto" style={{ color: "rgba(255,255,255,0.18)" }} />;
  return <span className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.75)" }}>{value}</span>;
}

export default function PricingPage() {
  const [, navigate] = useLocation();

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: "#0B0F17", color: "rgba(255,255,255,0.90)" }}
    >
      {/* Nav */}
      <header
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 md:px-12 h-16 border-b"
        style={{
          backgroundColor: "rgba(11,15,23,0.90)",
          backdropFilter: "blur(16px)",
          borderColor: "rgba(255,255,255,0.06)",
        }}
      >
        <button
          onClick={() => navigate("/landing")}
          className="flex items-center gap-2"
        >
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-sm text-white">Resolve Bridge</span>
        </button>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/")}
            className="text-sm px-4 py-1.5 rounded-lg transition-all"
            style={{ color: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,255,255,0.08)" }}
          >
            Open App
          </button>
        </div>
      </header>

      <div className="pt-24 pb-24 px-6">
        {/* Header */}
        <div className="text-center mb-16 max-w-2xl mx-auto">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium mb-5"
            style={{
              backgroundColor: "rgba(34,197,94,0.10)",
              border: "1px solid rgba(34,197,94,0.25)",
              color: "#22C55E",
            }}
          >
            <Shield className="w-3 h-3" /> 30-day money-back guarantee · No credit card for trial
          </div>
          <h1 className="text-5xl md:text-6xl font-black text-white mb-4">
            Simple pricing
          </h1>
          <p className="text-lg" style={{ color: "rgba(255,255,255,0.45)" }}>
            7-day free trial on all plans. Cancel anytime. Upgrade or downgrade whenever you want.
          </p>
        </div>

        {/* Cards */}
        <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-5 mb-16">
          {PLANS.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: i * 0.1 }}
              className="relative flex flex-col p-7 rounded-2xl"
              style={{
                backgroundColor: plan.popular ? "rgba(168,85,247,0.06)" : "rgba(15,22,35,0.85)",
                border: plan.popular ? "1px solid rgba(168,85,247,0.35)" : "1px solid rgba(255,255,255,0.07)",
                boxShadow: plan.popular ? "0 0 40px rgba(168,85,247,0.10)" : "none",
              }}
            >
              {plan.popular && (
                <div
                  className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5"
                  style={{ background: "linear-gradient(135deg,#A855F7,#6AA6FF)", color: "#fff" }}
                >
                  <Star className="w-3 h-3 fill-white" /> Most Popular
                </div>
              )}

              <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: plan.color }}>
                {plan.name}
              </p>
              <div className="flex items-end gap-1 mb-1">
                <span className="text-4xl font-black text-white">${plan.price}</span>
                <span className="text-sm mb-1.5" style={{ color: "rgba(255,255,255,0.35)" }}>/mo</span>
              </div>
              <p className="text-[11px] mb-1" style={{ color: "rgba(255,255,255,0.35)" }}>
                or ${plan.yearlyPrice}/mo billed yearly (save 2 months)
              </p>
              <p className="text-sm mt-2 mb-6" style={{ color: "rgba(255,255,255,0.50)" }}>
                {plan.desc}
              </p>

              <button
                className="w-full py-3 rounded-xl text-sm font-bold mb-6 transition-all flex items-center justify-center gap-2"
                style={
                  plan.popular
                    ? { background: "linear-gradient(135deg,#A855F7,#6AA6FF)", color: "#fff", boxShadow: "0 0 20px rgba(168,85,247,0.25)" }
                    : { backgroundColor: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.10)", color: "rgba(255,255,255,0.80)" }
                }
              >
                {plan.cta} <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <div className="space-y-2.5 flex-1">
                {Object.entries(plan.features)
                  .filter(([, v]) => v !== false)
                  .map(([k, v]) => (
                    <div key={k} className="flex items-center gap-2.5 text-sm">
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: plan.color }} />
                      <span style={{ color: "rgba(255,255,255,0.65)" }}>
                        {typeof v === "string" && v !== "true" ? (
                          <><strong style={{ color: "rgba(255,255,255,0.90)" }}>{v}</strong> {k.toLowerCase()}</>
                        ) : k}
                      </span>
                    </div>
                  ))}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Full comparison table */}
        <div className="max-w-5xl mx-auto mb-20">
          <h2 className="text-2xl font-black text-white text-center mb-8">Full feature comparison</h2>
          <div
            className="rounded-2xl overflow-hidden"
            style={{ border: "1px solid rgba(255,255,255,0.07)" }}
          >
            {/* Table header */}
            <div
              className="grid grid-cols-4 px-5 py-4"
              style={{
                backgroundColor: "rgba(15,22,35,0.95)",
                borderBottom: "1px solid rgba(255,255,255,0.07)",
              }}
            >
              <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.35)" }}>
                Feature
              </div>
              {PLANS.map((p) => (
                <div key={p.name} className="text-center">
                  <p className="text-sm font-bold" style={{ color: p.color }}>{p.name}</p>
                  <p className="text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>${p.price}/mo</p>
                </div>
              ))}
            </div>

            {FEATURE_ROWS.map((row, i) => (
              <div
                key={row}
                className="grid grid-cols-4 px-5 py-3.5 items-center"
                style={{
                  backgroundColor: i % 2 === 0 ? "rgba(15,22,35,0.70)" : "rgba(15,22,35,0.50)",
                  borderBottom: i < FEATURE_ROWS.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                }}
              >
                <p className="text-sm" style={{ color: "rgba(255,255,255,0.65)" }}>{row}</p>
                {PLANS.map((p) => (
                  <div key={p.name} className="text-center">
                    <FeatureValue value={p.features[row as keyof typeof p.features] as any} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Add-ons */}
        <div className="max-w-5xl mx-auto mb-20">
          <h2 className="text-2xl font-black text-white text-center mb-3">Add-ons & one-time options</h2>
          <p className="text-center text-sm mb-8" style={{ color: "rgba(255,255,255,0.40)" }}>
            Pair with any plan or buy standalone.
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            {ADDONS.map((a) => (
              <div
                key={a.name}
                className="flex items-start justify-between gap-4 p-5 rounded-2xl"
                style={{
                  backgroundColor: "rgba(15,22,35,0.85)",
                  border: "1px solid rgba(255,255,255,0.07)",
                }}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-bold text-white text-sm">{a.name}</p>
                    {a.badge && (
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full font-medium"
                        style={{
                          backgroundColor: "rgba(79,140,255,0.12)",
                          color: "#6AA6FF",
                          border: "1px solid rgba(79,140,255,0.25)",
                        }}
                      >
                        {a.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
                    {a.desc}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-black text-white">{a.price}</p>
                  <button
                    className="mt-2 text-xs px-3 py-1.5 rounded-lg transition-all"
                    style={{
                      backgroundColor: "rgba(255,255,255,0.07)",
                      border: "1px solid rgba(255,255,255,0.10)",
                      color: "rgba(255,255,255,0.65)",
                    }}
                  >
                    Get this →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ strip */}
        <div className="max-w-3xl mx-auto mb-20">
          <h2 className="text-2xl font-black text-white text-center mb-8">Pricing questions</h2>
          <div className="space-y-4">
            {[
              { q: "Is there a free trial?", a: "Yes — 7 days free on any plan, no credit card required. You get the full feature set of your chosen plan during the trial." },
              { q: "Can I switch plans later?", a: "Absolutely. Upgrade or downgrade at any time. Upgrades take effect immediately. Downgrades take effect at the next billing cycle." },
              { q: "What's the money-back guarantee?", a: "If you're unhappy for any reason within 30 days of your first payment, we'll refund you fully — no questions asked." },
              { q: "Do you offer yearly billing?", a: "Yes. Pay yearly and get 2 months free (effectively paying for 10, getting 12). The price is shown on each plan card." },
            ].map((faq) => (
              <div
                key={faq.q}
                className="p-5 rounded-xl"
                style={{ backgroundColor: "rgba(15,22,35,0.85)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <p className="font-semibold text-sm text-white mb-1.5">{faq.q}</p>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.50)" }}>{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Final CTA */}
        <div className="max-w-2xl mx-auto text-center">
          <div
            className="p-10 rounded-3xl"
            style={{
              background: "linear-gradient(135deg, rgba(79,140,255,0.10), rgba(168,85,247,0.10))",
              border: "1px solid rgba(79,140,255,0.18)",
            }}
          >
            <Zap className="w-9 h-9 mx-auto mb-4" style={{ color: "#6AA6FF" }} />
            <h2 className="text-3xl font-black text-white mb-3">Ready to move faster?</h2>
            <p className="mb-7 text-sm" style={{ color: "rgba(255,255,255,0.50)" }}>
              7-day free trial. Setup in under 2 minutes. Cancel any time.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                className="flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm transition-all"
                style={{
                  background: "linear-gradient(135deg,#4F8CFF,#6AA6FF)",
                  color: "#fff",
                  boxShadow: "0 0 24px rgba(79,140,255,0.30)",
                }}
              >
                Start free — 7 days <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="mailto:hello@resolvebridge.com"
                className="flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-medium text-sm"
                style={{
                  backgroundColor: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.10)",
                  color: "rgba(255,255,255,0.75)",
                }}
              >
                <Globe className="w-4 h-4" /> Talk to sales
              </a>
            </div>
            <p className="text-[11px] mt-4 flex items-center justify-center gap-1.5" style={{ color: "rgba(255,255,255,0.28)" }}>
              <Clock className="w-3 h-3" /> Average setup time: 90 seconds
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer
        className="py-8 px-6 border-t text-center"
        style={{ borderColor: "rgba(255,255,255,0.06)" }}
      >
        <p className="text-xs" style={{ color: "rgba(255,255,255,0.25)" }}>
          © 2026 Resolve Bridge · All prices in USD · Taxes may apply
        </p>
      </footer>
    </div>
  );
}
