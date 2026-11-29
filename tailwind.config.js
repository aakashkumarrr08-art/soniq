/** @type {import("tailwindcss").Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        vasufy: {
          bg: "#0a0a0d",
          surface: "#121217",
          card: "#181820",
          cardHover: "#242430",
          cardActive: "#2e2e3d",
          border: "#262633",
          input: "#1e1e28",
          primary: "#10b981", // Emerald accent
          primaryHover: "#059669",
          cyan: "#06b6d4",
          violet: "#6366f1",
          text: "#f9fafb",
          subdued: "#9ca3af",
          muted: "#6b7280"
        }
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Outfit", "-apple-system", "BlinkMacSystemFont", "sans-serif"]
      },
      boxShadow: {
        "player": "0 -4px 24px rgba(0, 0, 0, 0.6)",
        "card-hover": "0 12px 32px rgba(0, 0, 0, 0.5)",
        "play-btn": "0 8px 16px rgba(16, 185, 129, 0.4)",
      }
    },
  },
  plugins: [],
};
