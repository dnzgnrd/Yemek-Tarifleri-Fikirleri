/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          DEFAULT: '#FFF4EC',
          dark: '#F2C6D0',
        },
        paper: '#FFFFFF',
        ink: {
          DEFAULT: '#4A2A2F',
          muted: '#7A5A5F',
        },
        muted: '#7A5A5F',
        line: '#F2C6D0',
        tomato: {
          DEFAULT: '#D6385A',
          dark: '#A82A46',
          light: '#F58BA6',
        },
        berry: {
          DEFAULT: '#8E2C48',
          dark: '#6E1F34',
          light: '#A33A55',
        },
        saffron: {
          DEFAULT: '#FFC857',
          light: '#FFE9A3',
          shadow: '#D9A52B',
        },
        olive: '#3E7B45',
        peach: '#FFD9A8',
        bubblegum: '#FFC9D4',
        mint: '#D7ECC9',
        sky: '#CFDDFB',
        butter: '#FFE9A3',
        lilac: '#E6D5F5',
      },
      fontFamily: {
        display: ['Fredoka', 'system-ui', 'sans-serif'],
        body: ['Nunito', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        candy: '0 6px 0 #F2C6D0',
        'btn-primary': '0 4px 0 #A82A46',
        'btn-primary-press': '0 2px 0 #A82A46',
        'btn-secondary': '0 4px 0 #D9A52B',
        'btn-secondary-press': '0 2px 0 #D9A52B',
      },
      keyframes: {
        // Idle: hareket ~%0–15 (~0,7s), kalan ~4,1s bekleme → toplam 4,8s
        'donut-bounce': {
          '0%, 15%, 100%': { transform: 'translateY(0) scale(1, 1)' },
          '5%': { transform: 'translateY(-16%) scale(0.97, 1.06)' },
          '10%': { transform: 'translateY(0) scale(1.1, 0.86)' },
          '13%': { transform: 'translateY(-4%) scale(0.99, 1.02)' },
        },
        'donut-spin': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'donut-bounce': 'donut-bounce 4.8s ease-in-out infinite',
        'donut-spin': 'donut-spin 0.7s ease-in-out 1',
      },
    },
  },
  plugins: [],
}
