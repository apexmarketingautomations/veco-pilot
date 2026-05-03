export const colors = {
  base: "#0B0F17",
  panel: "#0F1623",
  elevated: "#111C2E",
  border: "rgba(255,255,255,0.06)",
  borderHover: "rgba(255,255,255,0.12)",

  primaryFrom: "#4F8CFF",
  primaryTo: "#6AA6FF",
  primaryGlow: "rgba(79,140,255,0.25)",

  success: "#22C55E",
  successDim: "rgba(34,197,94,0.15)",
  warning: "#EAB308",
  warningDim: "rgba(234,179,8,0.15)",
  danger: "#EF4444",
  dangerDim: "rgba(239,68,68,0.12)",

  textPrimary: "rgba(255,255,255,0.92)",
  textSecondary: "rgba(255,255,255,0.55)",
  textMuted: "rgba(255,255,255,0.30)",
};

export const glass = {
  background: "rgba(15,22,35,0.75)",
  backdropBlur: "12px",
  border: "1px solid rgba(255,255,255,0.06)",
  borderRadius: "16px",
};

export const shadows = {
  card: "0 1px 3px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.04)",
  cardHover: "0 4px 20px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.08)",
  glow: "0 0 20px rgba(79,140,255,0.3)",
};

export const motion = {
  cardHover: { y: -2, boxShadow: shadows.cardHover },
  cardTap: { scale: 0.98 },
  transition: { duration: 0.18, ease: [0.4, 0, 0.2, 1] as const },
  pageTransition: {
    initial: { opacity: 0, x: 8 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -8 },
    transition: { duration: 0.22, ease: [0.4, 0, 0.2, 1] as const },
  },
};
