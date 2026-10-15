/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          dark: "#173528",   // navbar / deep green
          DEFAULT: "#1F6B3D", // primary green (buttons, highlights)
          light: "#E3F3D1",  // soft green pill / active nav bg
          surface: "#F2F5ED", // page background
        },
        warn: {
          bg: "#FCEFD9",
          text: "#B5790A",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: {
        xl2: "1rem",
      },
    },
  },
  plugins: [],
};
