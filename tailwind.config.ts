import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#0E2A5C',
          'navy-hover': '#091D42',
          'navy-tint': '#E8EEF7',
          gold: '#D4A72C',
          'gold-soft': '#F5DF99',
        },
        ink: {
          primary: '#141A26',
          secondary: '#475569',
        },
        surface: {
          app: '#F4F6FA',
          card: '#FFFFFF',
          subtle: '#F8FAFC',
        },
        control: {
          border: '#64748B',
        },
      },
      fontFamily: {
        sans: ['var(--font-jakarta)', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        brutal: '0 5px 0 0 #0E2A5C',
        'brutal-ink': '0 5px 0 0 #141A26',
        'brutal-sm': '0 3px 0 0 #0E2A5C',
        modal: '0 20px 40px -12px rgba(20, 26, 38, 0.22)',
      },
    },
  },
  plugins: [],
};

export default config;
