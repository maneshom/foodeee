/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        xs: '420px',
      },
      colors: {
        forest: {
          50: '#f0f6f3',
          100: '#dbe9e2',
          200: '#b8d4c6',
          300: '#8bb8a3',
          400: '#5e987e',
          500: '#3e7c62',
          600: '#2d624d',
          700: '#234f3f',
          800: '#1b3f33',
          900: '#16342b',
          950: '#0b1d18',
        },
        cream: {
          50: '#fffefb',
          100: '#fdfbf7',
          200: '#fbf7ee',
          300: '#f5edd9',
          400: '#ede0bf',
          500: '#decba1',
          600: '#c8b180',
          700: '#a69062',
          800: '#7e6c49',
          900: '#564932',
        },
        sage: {
          50: '#f5f7f5',
          100: '#e8ece8',
          200: '#d2dcd3',
          300: '#b2c3b4',
          400: '#8ea691',
          500: '#718b74',
          600: '#566e59',
          700: '#435646',
          800: '#38463a',
          900: '#2f3b31',
        },
        food: {
          orange: '#e85934',
          darkOrange: '#cb431f',
          lightOrange: '#fff1ec',
          gold: '#e59d28',
          honey: '#f6ad55',
        },
      },
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        serif: [
          'Playfair Display',
          'Georgia',
          'serif',
        ],
      },
      boxShadow: {
        'soft-sm': '0 2px 8px -2px rgba(22, 52, 43, 0.05)',
        'soft': '0 8px 24px -4px rgba(22, 52, 43, 0.07)',
        'soft-lg': '0 16px 36px -6px rgba(22, 52, 43, 0.1)',
        'card': '0 4px 20px -2px rgba(22, 52, 43, 0.06)',
        'card-hover': '0 12px 30px -4px rgba(22, 52, 43, 0.12)',
      },
      borderRadius: {
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
}
