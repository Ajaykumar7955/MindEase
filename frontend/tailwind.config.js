/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        lavender: {
          50: '#F9F8FF',
          100: '#F3F0FF',
          200: '#E9E2FF',
          300: '#D8CCFF',
        },
        royal: {
          600: '#6D28D9',
          700: '#5B21B6',
          800: '#4C1D95',
          900: '#2E1065',
        },
        skycalm: {
          50: '#F0F7FF',
          100: '#E0F0FE',
          200: '#BAE0FD',
          500: '#38BDF8',
          600: '#0284C7',
        },
      },
      boxShadow: {
        soft: '0 4px 24px -4px rgba(76, 29, 149, 0.06), 0 1px 3px rgba(15, 23, 42, 0.04)',
        card: '0 2px 12px -2px rgba(76, 29, 149, 0.05)',
      },
    },
  },
  plugins: [],
};

