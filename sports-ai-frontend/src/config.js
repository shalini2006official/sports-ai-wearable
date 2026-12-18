export const API_BASE =
  import.meta.env.VITE_API_BASE || "http://127.0.0.1:5000";

export function getTheme(dark = true) {
  if (dark) {
    return {
      dark: true,
      void: "#060A12",
      panel: "#0B1220",
      panel2: "#0F1830",
      cardBg: "linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.015))",
      subtleBg: "rgba(255,255,255,0.04)",
      border: "rgba(148,178,222,0.12)",
      borderBright: "rgba(94,234,255,0.35)",
      cyan: "#22D3EE",
      blue: "#3B82F6",
      pulse: "#FB7185",
      green: "#34D399",
      amber: "#FBBF24",
      text: "#E7EEF9",
      muted: "#7E8CA6",
      muted2: "#54607A",
      navBg: "rgba(6,10,18,0.82)",
    };
  }
  return {
    dark: false,
    void: "#F1F5F9",
    panel: "#FFFFFF",
    panel2: "#F8FAFC",
    cardBg: "#FFFFFF",
    subtleBg: "rgba(15,23,42,0.05)",
    border: "rgba(15,23,42,0.12)",
    borderBright: "rgba(8,145,178,0.4)",
    cyan: "#0891B2",
    blue: "#2563EB",
    pulse: "#E11D48",
    green: "#059669",
    amber: "#D97706",
    text: "#0F172A",
    muted: "#475569",
    muted2: "#64748B",
    navBg: "rgba(255,255,255,0.88)",
  };
}
