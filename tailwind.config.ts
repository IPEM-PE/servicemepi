import type { Config } from "tailwindcss";

// Paleta institucional derivada do azul da marca IPEM PE. `accent` continua
// apontando para o mesmo azul de antes (brand-600), então nenhuma tela
// existente perde contraste ao migrar para os novos tokens.
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#F2F7FC",
          100: "#E1ECF7",
          200: "#C3D9EF",
          300: "#96BCE0",
          400: "#5E97CB",
          500: "#3A79B8",
          600: "#2B6CB0",
          700: "#1F5590",
          800: "#1A4472",
          900: "#153A61",
          950: "#0C2440",
        },
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        low: "rgb(var(--muted) / <alpha-value>)",
        canvas: "rgb(var(--canvas) / <alpha-value>)",
        paper: "rgb(var(--paper) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        lineStrong: "rgb(var(--line-strong) / <alpha-value>)",
        accent: "#2B6CB0",
        accentSoft: "rgb(var(--accent-soft) / <alpha-value>)",
        success: "rgb(var(--success) / <alpha-value>)",
        successSoft: "rgb(var(--success-soft) / <alpha-value>)",
        warn: "rgb(var(--warn) / <alpha-value>)",
        warnSoft: "rgb(var(--warn-soft) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)",
        dangerSoft: "rgb(var(--danger-soft) / <alpha-value>)",
        lowSoft: "rgb(var(--low-soft) / <alpha-value>)",
        critical: "rgb(var(--danger) / <alpha-value>)",
        criticalSoft: "rgb(var(--danger-soft) / <alpha-value>)",
        high: "rgb(var(--warn) / <alpha-value>)",
        highSoft: "rgb(var(--warn-soft) / <alpha-value>)",
        normal: "#2B6CB0",
      },
      fontFamily: {
        display: ["Inter", "-apple-system", "Segoe UI", "system-ui", "sans-serif"],
        body: ["Inter", "-apple-system", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      fontSize: {
        "2xs": ["11px", { lineHeight: "16px" }],
      },
      borderRadius: {
        sm: "6px",
        md: "10px",
        lg: "14px",
        xl: "20px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,27,42,0.04), 0 1px 3px rgba(15,27,42,0.06)",
        pop: "0 12px 32px -14px rgba(15,27,42,0.28)",
        rail: "0 1px 0 rgba(255,255,255,0.06) inset",
      },
    },
  },
  plugins: [],
};
export default config;
