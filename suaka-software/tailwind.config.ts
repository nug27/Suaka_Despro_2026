import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["General Sans", "sans-serif"],
        display: ["Cabinet Grotesk", "sans-serif"],
      },
      colors: {
        suaka: {
          primary: "#4CAF4F",
          error: "#E53835",
          info: "#2194F3",
          background: "#F8FAFC",
          surface: "#FFFFFF",
          text: {
            main: "#1D2939",
            muted: "#7A7A7A",
          },
          border: "#EAECF0",
          badge: {
            green: "#C8E6C9",
            red: "#FF7C79",
            gray: "#F5F7FA",
          },
        },
      },
      boxShadow: {
        soft: "0 2px 10px rgba(0, 0, 0, 0.02)",
      },
    },
  },
  plugins: [],
};

export default config;
