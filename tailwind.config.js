/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#0B1F3A",
        orange: "#FF7A00",
        surface: "#F4F7FC",
      },
      boxShadow: {
        glass: "0 8px 30px rgba(11, 31, 58, 0.15)",
      },
      borderRadius: {
        xl2: "1rem",
      },
    },
  },
  plugins: [],
};
