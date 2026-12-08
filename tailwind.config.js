/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          50: '#F4F4F7',
          100: '#E9E9EF',
          200: '#C9C9D6',
          300: '#9B9BB0',
          400: '#6E6E87',
          500: '#4C4C63',
          600: '#363648',
          700: '#262635',
          800: '#181822',
          900: '#101017',
          950: '#09090D',
        },
        gold: {
          100: '#FDF3E0',
          200: '#FAE0B3',
          300: '#F6CB85',
          400: '#F1B55C',
          500: '#E89B33',
          600: '#C97A1E',
          700: '#A05D17',
        },
        teal: {
          accent: '#3ECFBE',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        kenburns: {
          '0%': { transform: 'scale(1) translate(0, 0)' },
          '50%': { transform: 'scale(1.15) translate(-2%, -2%)' },
          '100%': { transform: 'scale(1) translate(0, 0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.7s ease-out both',
        float: 'float 5s ease-in-out infinite',
        kenburns: 'kenburns 8s ease-in-out infinite',
        shimmer: 'shimmer 2.2s linear infinite',
        'pulse-soft': 'pulse-soft 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
