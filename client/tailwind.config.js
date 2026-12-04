/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#D62828',
          50: '#FEF2F2',
          100: '#FEE2E2',
          200: '#FECACA',
          500: '#EF4444',
          600: '#D62828',
          700: '#B91C1C',
          800: '#991B1B',
        },
        navy: {
          DEFAULT: '#14213D',
          50: '#F1F5F9',
          100: '#E2E8F0',
          700: '#1E3A5F',
          800: '#14213D',
          900: '#0D172A',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(20, 33, 61, 0.06), 0 1px 2px -1px rgba(20, 33, 61, 0.06)',
        elevated: '0 10px 25px -5px rgba(20, 33, 61, 0.08), 0 8px 10px -6px rgba(20, 33, 61, 0.04)',
      },
    },
  },
  plugins: [],
};
