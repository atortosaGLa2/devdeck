import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        matrix: {
          bg:          '#0a0a0a',
          surface:     '#111111',
          'surface-2': '#161616',
          border:      '#1a1a1a',
          'border-2':  '#2a2a2a',
          green:       '#00ff41',
          'green-dim': '#00cc33',
          'green-glow':'rgba(0,255,65,0.12)',
          'green-muted':'rgba(0,255,65,0.06)',
          text:        '#e6e6e6',
          muted:       '#888888',
          'muted-2':   '#555555',
          error:       '#ff4444',
          warning:     '#ffaa00',
        },
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
        ui:   ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'green-glow': '0 0 20px rgba(0,255,65,0.15)',
        'green-glow-sm': '0 0 8px rgba(0,255,65,0.2)',
      },
      animation: {
        'cursor-blink': 'blink 1s step-end infinite',
        'shimmer': 'shimmer 2s infinite',
        'matrix-fall': 'matrixFall 20s linear infinite',
      },
      keyframes: {
        blink: { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0' } },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        matrixFall: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
      },
    },
  },
  plugins: [],
}

export default config
