import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Linear-inspired dark mode palette (POS mode)
        linear: {
          marketing: '#08090a',
          panel: '#0f1011',
          surface: '#191a1b',
          surfaceElevated: '#28282c',
          textPrimary: '#f7f8f8',
          textSecondary: '#d0d6e0',
          textTertiary: '#8a8f98',
          textQuaternary: '#62666d',
          brandIndigo: '#5e6ad2',
          accentViolet: '#7170ff',
          accentHover: '#828fff',
          borderSubtle: 'rgba(255,255,255,0.05)',
          borderStandard: 'rgba(255,255,255,0.08)',
          borderStrong: 'rgba(255,255,255,0.12)',
          success: '#10b981',
          warning: '#f59e0b',
          danger: '#ef4444',
        },
        // Vercel-inspired light mode palette (Admin mode)
        vercel: {
          bg: '#ffffff',
          textPrimary: '#171717',
          textSecondary: '#4d4d4d',
          textTertiary: '#666666',
          textQuaternary: '#808080',
          border: '#ebebeb',
          borderStrong: '#171717',
          surface: '#fafafa',
          surfaceHover: '#f5f5f5',
          accentBlue: '#0a72ef',
          accentPink: '#de1d8d',
          accentRed: '#ff5b4f',
          focusBlue: 'hsla(212, 100%, 48%, 1)',
          focusRing: 'rgba(147, 197, 253, 0.5)',
          badgeBlueBg: '#ebf5ff',
          badgeBlueText: '#0068d6',
          success: '#10b981',
          warning: '#f59e0b',
          danger: '#ef4444',
        },
        // Brand colors (shared)
        brand: {
          indigo: '#5e6ad2',
          violet: '#7170ff',
          violetHover: '#828fff',
        },
        // Semantic colors (auto-switch based on mode)
        background: 'var(--color-background)',
        foreground: 'var(--color-foreground)',
        card: 'var(--color-card)',
        'card-foreground': 'var(--color-card-foreground)',
        popover: 'var(--color-popover)',
        'popover-foreground': 'var(--color-popover-foreground)',
        primary: {
          DEFAULT: '#171717',
          foreground: '#ffffff',
          50: '#f5f5f5',
          100: '#e5e5e5',
          200: '#d4d4d4',
          300: '#a3a3a3',
          400: '#737373',
          500: '#171717',
          600: '#171717',
          700: '#171717',
          800: '#171717',
          900: '#171717',
        },
        secondary: 'var(--color-secondary)',
        'secondary-foreground': 'var(--color-secondary-foreground)',
        muted: 'var(--color-muted)',
        'muted-foreground': 'var(--color-muted-foreground)',
        accent: 'var(--color-accent)',
        'accent-foreground': 'var(--color-accent-foreground)',
        destructive: 'var(--color-destructive)',
        'destructive-foreground': 'var(--color-destructive-foreground)',
        border: 'var(--color-border)',
        input: 'var(--color-input)',
        ring: 'var(--color-ring)',
      },
      fontFamily: {
        // Linear-style: Inter Variable with cv01, ss03
        sans: [
          'Inter Variable',
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        // Vercel-style: Geist
        display: [
          'Geist',
          'Inter Variable',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'Geist Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'Liberation Mono',
          'Courier New',
          'monospace',
        ],
      },
      fontSize: {
        // Linear-inspired scale (dark mode / POS)
        'display-xl': ['4.5rem', { lineHeight: '1.0', letterSpacing: '-0.04em', fontWeight: '510' }],
        'display-lg': ['4rem', { lineHeight: '1.0', letterSpacing: '-0.035em', fontWeight: '510' }],
        'display-md': ['3rem', { lineHeight: '1.0', letterSpacing: '-0.026em', fontWeight: '510' }],
        'display-sm': ['2.25rem', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '510' }],
        'heading-xl': ['2rem', { lineHeight: '1.13', letterSpacing: '-0.022em', fontWeight: '400' }],
        'heading-lg': ['1.5rem', { lineHeight: '1.33', letterSpacing: '-0.018em', fontWeight: '400' }],
        'heading-md': ['1.25rem', { lineHeight: '1.33', letterSpacing: '-0.015em', fontWeight: '590' }],
        'body-lg': ['1.125rem', { lineHeight: '1.6', fontWeight: '400' }],
        'body': ['1rem', { lineHeight: '1.5', fontWeight: '400' }],
        'body-sm': ['0.875rem', { lineHeight: '1.5', fontWeight: '400' }],
        'body-xs': ['0.75rem', { lineHeight: '1.4', fontWeight: '400' }],
        'caption': ['0.8125rem', { lineHeight: '1.5', fontWeight: '510' }],
        'micro': ['0.6875rem', { lineHeight: '1.4', fontWeight: '510' }],
      },
      spacing: {
        // Linear 8px base with micro adjustments
        '0': '0',
        '1': '0.0625rem', // 1px
        '2': '0.125rem',  // 2px
        '3': '0.1875rem', // 3px
        '4': '0.25rem',   // 4px
        '5': '0.3125rem', // 5px
        '6': '0.375rem',  // 6px
        '7': '0.4375rem', // 7px (Linear micro)
        '8': '0.5rem',    // 8px base
        '9': '0.5625rem', // 9px
        '10': '0.625rem', // 10px
        '11': '0.6875rem', // 11px (Linear micro)
        '12': '0.75rem',  // 12px
        '14': '0.875rem', // 14px
        '16': '1rem',     // 16px
        '18': '1.125rem', // 18px
        '20': '1.25rem',  // 20px
        '22': '1.375rem', // 22px
        '24': '1.5rem',   // 24px
        '28': '1.75rem',  // 28px
        '32': '2rem',     // 32px
        '36': '2.25rem',  // 36px
        '40': '2.5rem',   // 40px
        '48': '3rem',     // 48px
        '56': '3.5rem',   // 56px
        '64': '4rem',     // 64px
        '80': '5rem',     // 80px
        '96': '6rem',     // 96px
        '128': '8rem',    // 128px
      },
      borderRadius: {
        'micro': '2px',
        'sm': '4px',
        'DEFAULT': '6px',
        'md': '8px',
        'lg': '12px',
        'xl': '16px',
        '2xl': '22px',
        'full': '9999px',
        'circle': '50%',
      },
      boxShadow: {
        // Linear-style shadows (dark mode)
        'linear-subtle': 'rgba(0, 0, 0, 0.2) 0px 0px 0px 1px',
        'linear-surface': 'rgba(255,255,255,0.05) 0px 0px 0px 1px, rgba(255,255,255,0.02) 0px 2px 2px',
        'linear-elevated': 'rgba(255,255,255,0.05) 0px 0px 0px 1px, rgba(255,255,255,0.02) 0px 4px 4px, rgba(255,255,255,0.01) 0px 12px 12px -12px',
        'linear-inset': 'rgba(0,0,0,0.2) 0px 0px 12px 0px inset',
        'linear-focus': 'rgba(0,0,0,0.1) 0px 4px 12px',
        'linear-dialog': 'rgba(0,0,0,0.4) 0px 8px 2px, rgba(0,0,0,0.01) 0px 5px 2px, rgba(0,0,0,0.04) 0px 3px 2px, rgba(0,0,0,0.07) 0px 1px 1px, rgba(0,0,0,0.08) 0px 0px 1px',
        
        // Vercel-style shadows (light mode)
        'vercel-border': 'rgba(0, 0, 0, 0.08) 0px 0px 0px 1px',
        'vercel-light-border': 'rgb(235, 235, 235) 0px 0px 0px 1px',
        'vercel-subtle': 'rgba(0, 0, 0, 0.04) 0px 2px 2px',
        'vercel-card': 'rgba(0,0,0,0.08) 0px 0px 0px 1px, rgba(0,0,0,0.04) 0px 2px 2px, rgba(0,0,0,0.04) 0px 8px 8px -8px, #fafafa 0px 0px 0px 1px',
        'vercel-focus': '2px solid hsla(212, 100%, 48%, 1)',
        
        // Unified semantic shadows
        'border': 'var(--shadow-border)',
        'surface': 'var(--shadow-surface)',
        'elevated': 'var(--shadow-elevated)',
        'focus': 'var(--shadow-focus)',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.15s ease-out',
        'spin-slow': 'spin 2s linear infinite',
        'pulse-soft': 'pulse 3s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      transitionDuration: {
        'instant': '50ms',
        'fast': '150ms',
        'normal': '200ms',
        'slow': '300ms',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        'smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
    },
  },
  plugins: [],
};

export default config;