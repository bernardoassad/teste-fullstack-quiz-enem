/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F7F5EF',
        ink: { DEFAULT: '#14161F', soft: '#4A4E5E', muted: '#8A8D99' },
        line: '#E4E1D8',
        // "Marca-texto": a cor de destaque do produto, como num caderno de estudos.
        marker: { DEFAULT: '#FFE14D', soft: '#FFF3B0', strong: '#F5C800' },
        band: {
          start: '#E8634F',
          building: '#E89A1E',
          good: '#139A6A',
          final: '#4656CF',
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(20,22,31,0.04), 0 8px 24px -12px rgba(20,22,31,0.18)',
        pop: '4px 4px 0 0 #14161F',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        shimmer: 'shimmer 1.4s infinite',
      },
    },
  },
  plugins: [],
};
