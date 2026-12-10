/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Papel y crema: el cuerpo de la camara de la ilustracion
        paper: {
          50: '#FBF7EF',
          100: '#F5EEE0',
          200: '#EAE0CC',
          300: '#DCCFB4',
        },
        cream: '#F3E7D3',
        // Teal: el metal de la camara
        teal: {
          50: '#F0F8F7',
          100: '#DCF0ED',
          200: '#BADFDB',
          300: '#8FCBC4',
          400: '#6FB7B2',
          500: '#4F9E99',
          600: '#3F817D',
          700: '#356763',
          800: '#2E5250',
          900: '#284443',
        },
        // Tinta calida: el contorno y el texto
        ink: {
          50: '#F8F7F4',
          100: '#EFEDE7',
          200: '#DBD7CE',
          300: '#B8B2A6',
          400: '#8F887B',
          500: '#6B6458',
          600: '#524C43',
          700: '#403B34',
          800: '#2E2A25',
          900: '#211E1A',
        },
        // Dorado: los botones de la camara
        gold: {
          200: '#F7E3B4',
          300: '#F2CE7E',
          400: '#E9BA55',
          500: '#DFA63C',
          600: '#B98328',
        },
        // Rojo: el disparador
        rojo: {
          300: '#EE9A95',
          400: '#E0706A',
          500: '#D2504B',
          600: '#B33F3A',
        },
      },
      fontFamily: {
        sans: [
          'system-ui',
          '-apple-system',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
        // Redondeada, como los volumenes de la camara ilustrada
        display: [
          'ui-rounded',
          '"SF Pro Rounded"',
          '"Segoe UI Variable Display"',
          '"Nunito"',
          'system-ui',
          'sans-serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: {
        control: '10px',
        card: '14px',
        panel: '18px',
      },
      animation: {
        'fade-in': 'fadeIn 0.25s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
}
