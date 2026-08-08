/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#0F172A",
        orange: "#008751",
        brand: {
          DEFAULT: "#008751",
          dark: "#006B3F",
          deep: "#004D2C",
          soft: "#E8F5EE",
          ink: "#0F172A",
          accent: "#C4A035",
        },
        surface: "#F5F9F6",
      },
      boxShadow: {
        glass: "0 8px 30px rgba(0, 77, 44, 0.12)",
      },
      borderRadius: {
        xl2: "1rem",
      },
    },
  },
  plugins: [],
};
