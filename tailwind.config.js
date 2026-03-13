/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        strat: {
          black: "#0a0a0a",
          dark: "#1e3a5f",
          mid: "#2563eb",
          light: "#7dd3fc",
          muted: "#94a3b8",
        },
      },
    },
  },
  plugins: [],
};
