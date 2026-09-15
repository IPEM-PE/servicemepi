import type { Config } from "tailwindcss";

// Paleta institucional derivada do azul da marca IPEM PE. `accent` continua
// apontando para o mesmo azul de antes (brand-600), então nenhuma tela
// existente perde contraste ao migrar para os novos tokens.
const config: Config = {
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
        ink: "#0F1B2A",
        muted: "#5B6B7F",
        low: "#5B6B7F",
        canvas: "#F4F7FB",
        paper: "#F7F9FC",
        line: "#E2E8F0",
        lineStrong: "#CBD6E4",
        accent: "#2B6CB0",
        accentSoft: "#E1ECF7",
        success: "#1B6E52",
        successSoft: "#E3F3EC",
        warn: "#8A5A12",
        warnSoft: "#FDF1DC",
        danger: "#A32B21",
        dangerSoft: "#FBE9E7",
        lowSoft: "#EEF1F6",
        critical: "#A32B21",
        criticalSoft: "#FBE9E7",
        high: "#8A5A12",
        highSoft: "#FDF1DC",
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
