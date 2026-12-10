import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#09090B",
        surface: "#111114",
        elevated: "#18181D",
        hairline: "#23232B",
        bone: "#F4F1EA",
        muted: "#9A9892",
        acid: "#E8FF00",
        positive: "#22C55E",
        negative: "#EF4444",
      },
      fontFamily: {
        display: ['"Space Grotesk"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        none: "0px",
        sharp: "2px",
      },
    },
  },
  plugins: [],
};

export default config;
