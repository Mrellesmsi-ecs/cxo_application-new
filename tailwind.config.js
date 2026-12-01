/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#4F46E5", dark: "#3730A3", light: "#EEF2FF" },
        ink: "#0F172A",
        muted: "#64748B",
      },
    },
  },
  plugins: [],
};
