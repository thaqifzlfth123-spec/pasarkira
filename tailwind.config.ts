import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F7F6F2',
        card: '#FFFFFF',
        ink: '#1C1F1D',
        muted: '#4A514D',
        emerald: {
          DEFAULT: '#166534',
          hover: '#14532D',
          active: '#0F3F22',
        },
        terracotta: {
          DEFAULT: '#C2410C',
          tint: '#FFF7ED',
        },
        fair: '#15803D',
        high: '#B45309',
        spike: '#B91C1C',
        line: '#D9D5C9',
      },
      fontFamily: {
        jakarta: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '8px',
        control: '6px',
        badge: '4px',
      },
    },
  },
  plugins: [],
};

export default config;
