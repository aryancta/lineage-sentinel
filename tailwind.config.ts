import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(215 28% 20%)",
        input: "hsl(215 28% 20%)",
        ring: "hsl(158 64% 45%)",
        background: "hsl(222 47% 6%)",
        foreground: "hsl(210 40% 96%)",
        muted: {
          DEFAULT: "hsl(217 33% 14%)",
          foreground: "hsl(215 20% 62%)",
        },
        card: {
          DEFAULT: "hsl(222 44% 9%)",
          foreground: "hsl(210 40% 96%)",
        },
        primary: {
          DEFAULT: "hsl(158 64% 45%)",
          foreground: "hsl(222 47% 6%)",
        },
        accent: {
          DEFAULT: "hsl(199 89% 55%)",
          foreground: "hsl(222 47% 6%)",
        },
        danger: {
          DEFAULT: "hsl(0 72% 55%)",
          foreground: "hsl(210 40% 96%)",
        },
        warn: {
          DEFAULT: "hsl(38 92% 55%)",
          foreground: "hsl(222 47% 6%)",
        },
      },
      borderRadius: {
        lg: "0.75rem",
        md: "0.5rem",
        sm: "0.375rem",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-ring": {
          "0%, 100%": { opacity: "0.4" },
          "50%": { opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.4s ease-out",
        "pulse-ring": "pulse-ring 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
