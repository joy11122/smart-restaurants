import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["var(--font-ui)", "Segoe UI", "system-ui", "sans-serif"] },
      colors: {
        ink: "#24211f",
        brand: { 50: "#f8f3ee", 100: "#f3e9df", 500: "#8b5e3c", 600: "#70472c", 700: "#5b3925" },
        canvas: "#f7f7f5",
        surface: "#ffffff",
        muted: "#77716b",
        line: "#e8e3dd"
      }
    }
  },
  plugins: []
};
export default config;
