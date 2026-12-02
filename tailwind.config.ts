import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F6F7F2',
        card: '#FFFFFF',
        ink: '#172B23',
        muted: '#4A514D',
        emerald: {
          DEFAULT: '#17633D',
          hover: '#135233',
          active: '#0F3F22',
        },
        terracotta: {
          DEFAULT: '#E58A39',
          tint: '#FDF3E8',
        },
        savings: '#DCEFE1',
        fair: '#15803D',
        high: '#B45309',
        spike: '#B91C1C',
        line: '#D9D5C9',
      },
      fontFamily: {
        jakarta: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        control: '12px',
        badge: '6px',
      },
      maxWidth: {
        dashboard: '1280px',
      },
    },
  },
  plugins: [],
};

export default config;
