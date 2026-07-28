/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#f0f4ff',
          100: '#dce8ff',
          200: '#b9d0ff',
          300: '#84acff',
          400: '#4d7eff',
          500: '#2255f5',
          600: '#1740e8',
          700: '#122fd4',
          800: '#1427ab',
          900: '#162585',
        },
      },
      boxShadow: {
        'glow': '0 0 20px rgba(34, 85, 245, 0.25)',
        'glow-violet': '0 0 20px rgba(124, 58, 237, 0.2)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
      animation: {
        'fade-in-up': 'fade-in-up 0.4s ease-out forwards',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
