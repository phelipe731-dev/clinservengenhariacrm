import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#e6f3fb",
          100: "#d2ecfb",
          500: "#0369a1",
          600: "#05567f",
          700: "#083e5c"
        },
        ink: {
          900: "#071e2e",
          800: "#0f2a3f",
          700: "#21435f"
        },
        mint: {
          50: "#e8fffb",
          100: "#cff9f0",
          500: "#14b8a6",
          600: "#0f8d82"
        }
      },
      boxShadow: {
        soft: "0 24px 60px rgba(7, 30, 46, 0.10)",
        insetCard: "inset 0 1px 0 rgba(255,255,255,0.6)"
      }
    }
  },
  plugins: []
};

export default config;
