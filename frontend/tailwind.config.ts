import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f2f6ff",
          100: "#e2eaff",
          500: "#3659e3",
          600: "#2a47c4",
          700: "#20379a",
        },
      },
    },
  },
  plugins: [],
};
export default config;
