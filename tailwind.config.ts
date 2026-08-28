import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#161A1F",
        paper: "#F7F7F5",
        line: "#E3E1DB",
        accent: "#2B6CB0",
        accentSoft: "#DCE9F7",
        critical: "#B3261E",
        high: "#C2622A",
        normal: "#2B6CB0",
        low: "#5B6470",
      },
      fontFamily: {
        display: ["Georgia", "serif"],
        body: [
          "-apple-system",
          "Segoe UI",
          "Inter",
          "system-ui",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        sm: "4px",
        md: "6px",
      },
    },
  },
  plugins: [],
};
export default config;
