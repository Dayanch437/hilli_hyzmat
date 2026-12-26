/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // Same tablet breakpoint as the CSS grid (Tailwind's default is 640px)
      screens: { sm: "600px" },
      colors: {
        brand: {
          DEFAULT: "#991B1B",
          hover: "#7F1D1D",
          light: "#FEF2F2",
          soft: "#FEE2E2",
        },
        slate: {
          ink: "#1E293B",
          muted: "#64748B",
          border: "#E2E8F0",
          canvas: "#F8FAFC",
        },
        status: {
          success: "#10B981",
          warning: "#F59E0B",
          danger: "#EF4444",
          whatsapp: "#22C55E",
        },
      },
      borderRadius: {
        card: "12px",
      },
      fontFamily: {
        sans: ["Inter", "SF Pro Display", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
