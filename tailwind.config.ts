import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F6F7F2',
        card: '#FFFFFF',
        ink: '#14261E',
        muted: '#455A50',
        emerald: {
          DEFAULT: '#15623A',
          hover: '#104D2D',
          active: '#0C3B22',
        },
        terracotta: {
          DEFAULT: '#D96B27',
          tint: '#FDF3E8',
        },
        savings: '#DCEFE1',
        fair: '#15623A',
        high: '#A15500',
        spike: '#B91C1C',
        line: '#DCE0D6',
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
