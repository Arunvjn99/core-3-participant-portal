import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
          active: 'var(--color-primary-active)',
          subtle: 'var(--color-primary-subtle)',
          foreground: 'hsl(var(--ui-primary-foreground) / <alpha-value>)',
        },
        // shadcn/ui colour names (src/components/ui), from the --ui-* tokens in design-system/theme/ui.css
        background: 'hsl(var(--ui-background) / <alpha-value>)',
        foreground: 'hsl(var(--ui-foreground) / <alpha-value>)',
        card: { DEFAULT: 'hsl(var(--ui-card) / <alpha-value>)', foreground: 'hsl(var(--ui-card-foreground) / <alpha-value>)' },
        popover: { DEFAULT: 'hsl(var(--ui-popover) / <alpha-value>)', foreground: 'hsl(var(--ui-popover-foreground) / <alpha-value>)' },
        secondary: { DEFAULT: 'hsl(var(--ui-secondary) / <alpha-value>)', foreground: 'hsl(var(--ui-secondary-foreground) / <alpha-value>)' },
        muted: { DEFAULT: 'hsl(var(--ui-muted) / <alpha-value>)', foreground: 'hsl(var(--ui-muted-foreground) / <alpha-value>)' },
        accent: { DEFAULT: 'hsl(var(--ui-accent) / <alpha-value>)', foreground: 'hsl(var(--ui-accent-foreground) / <alpha-value>)' },
        destructive: { DEFAULT: 'hsl(var(--ui-destructive) / <alpha-value>)', foreground: 'hsl(var(--ui-destructive-foreground) / <alpha-value>)' },
        input: 'hsl(var(--ui-input) / <alpha-value>)',
        ring: 'hsl(var(--ui-ring) / <alpha-value>)',
        surface: {
          page: 'var(--surface-page)',
          card: 'var(--surface-card)',
          elevated: 'var(--surface-elevated)',
          overlay: 'var(--surface-overlay)',
          dark: 'var(--surface-dark)',
          'dark-secondary': 'var(--surface-dark-secondary)',
        },
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
          inverse: 'var(--text-inverse)',
          link: 'var(--text-link)',
        },
        border: {
          DEFAULT: 'hsl(var(--ui-border) / <alpha-value>)',
          default: 'var(--border-default)',
          focus: 'var(--border-focus)',
          strong: 'var(--border-strong)',
        },
        status: {
          success: 'var(--status-success)',
          'success-bg': 'var(--status-success-bg)',
          warning: 'var(--status-warning)',
          'warning-bg': 'var(--status-warning-bg)',
          danger: 'var(--status-danger)',
          'danger-bg': 'var(--status-danger-bg)',
          info: 'var(--status-info)',
          'info-bg': 'var(--status-info-bg)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif', 'var(--font-sans)'],
        display: ['var(--font-display)'],
        mono: ['var(--font-mono)'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
        full: '9999px',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        card: 'var(--shadow-card)',
        modal: 'var(--shadow-modal)',
        dropdown: 'var(--shadow-dropdown)',
        blue: '0 8px 24px rgba(37,99,235,0.15)',
        'blue-lg': '0 12px 40px rgba(37,99,235,0.2)',
        navbar: '0 8px 32px rgba(0,0,0,0.04)',
      },
      spacing: {
        xs: 'var(--space-xs)',
        sm: 'var(--space-sm)',
        md: 'var(--space-md)',
        base: 'var(--space-base)',
        lg: 'var(--space-lg)',
        xl: 'var(--space-xl)',
        '2xl': 'var(--space-2xl)',
        '3xl': 'var(--space-3xl)',
      },
    },
  },
  plugins: [],
}

export default config
