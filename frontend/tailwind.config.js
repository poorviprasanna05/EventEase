/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#FFF1F5',
          100: '#FCE7F3',
          200: '#F8BBD0',
          300: '#F48FB1',
          400: '#F472B6',
          500: '#EC4899',
          600: '#EC4899',
          700: '#DB2777',
          800: '#BE185D',
        },
        ink: {
          DEFAULT: '#29212B',
          muted: '#716773',
        },
        roseborder: '#F3DCE7',
      },
      boxShadow: {
        card: '0 2px 8px -1px rgba(236, 72, 153, 0.08), 0 1px 3px 0 rgba(41, 33, 43, 0.04)',
        elevated: '0 14px 32px -6px rgba(236, 72, 153, 0.14), 0 4px 12px -4px rgba(41, 33, 43, 0.06)',
      },
    },
  },
  plugins: [],
};
