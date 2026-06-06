/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        heritage: {
          50: "#FBF5EC",
          100: "#F6E9D4",
          200: "#EAD2A9",
          300: "#DDB67B",
          400: "#C99350",
          500: "#8B4513",
          600: "#6B3410",
          700: "#52280D",
          800: "#3E2723",
          900: "#2A1A17",
        },
        jade: {
          50: "#E8EDEB",
          100: "#CEDBD6",
          200: "#9CB7AE",
          300: "#6A9386",
          400: "#487064",
          500: "#2F4F4F",
          600: "#243E3E",
          700: "#1A2E2E",
          800: "#111F1F",
          900: "#090F0F",
        },
        gold: {
          50: "#FCF6E1",
          100: "#F8ECBA",
          200: "#F1DC7A",
          300: "#E9C93D",
          400: "#DAA520",
          500: "#B0840F",
          600: "#84640B",
          700: "#5C4508",
          800: "#3A2B05",
          900: "#1D1602",
        },
        parchment: {
          50: "#FEFCF8",
          100: "#FDF8F0",
          200: "#FAEFDC",
          300: "#F5E3C4",
        },
        seal: {
          red: "#B22222",
          green: "#2E8B57",
          yellow: "#DAA520",
        },
      },
      fontFamily: {
        song: ['"Noto Serif SC"', '"Source Han Serif SC"', '"SimSun"', "serif"],
        hei: ['"Noto Sans SC"', '"Source Han Sans SC"', '"PingFang SC"', "sans-serif"],
        mono: ['"JetBrains Mono"', '"SF Mono"', "monospace"],
      },
      boxShadow: {
        gold: "0 0 0 1px rgba(218,165,32,0.3), 0 4px 16px rgba(139,69,19,0.15)",
        card: "0 2px 8px rgba(62,39,35,0.08)",
        hover: "0 8px 24px rgba(62,39,35,0.12)",
      },
      borderRadius: {
        sm: "3px",
        md: "4px",
        lg: "6px",
      },
      backgroundImage: {
        "heritage-gradient":
          "linear-gradient(135deg, #8B4513 0%, #6B3410 100%)",
        "gold-gradient":
          "linear-gradient(135deg, #DAA520 0%, #B0840F 100%)",
        "parchment-texture":
          "radial-gradient(ellipse at top, #FDF8F0 0%, #FAEFDC 100%)",
      },
    },
  },
  plugins: [],
};
