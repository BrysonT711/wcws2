import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#0e0e0c',
          900: '#0e0e0c',
          800: '#1a1a18',
          700: '#262624',
          600: '#3a3a36',
          500: '#5a5a55',
          400: '#7c7c75',
        },
        paper: {
          DEFAULT: '#f4efe6',
          50: '#fbf8f1',
          100: '#f4efe6',
          200: '#e9e2d3',
          300: '#d6cdb8',
        },
        crimson: {
          DEFAULT: '#a4192d',
          deep: '#7a1322',
        },
        chalk: '#ffffff',
        signal: '#c89e3c', // muted gold scorebug accent
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(14,14,12,0.08), 0 12px 24px -16px rgba(14,14,12,0.18)',
        hard: '4px 4px 0 0 #0e0e0c',
      },
      letterSpacing: {
        wider2: '0.14em',
      },
    },
  },
  plugins: [],
} satisfies Config;
