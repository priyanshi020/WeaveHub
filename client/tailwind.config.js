/**
 * WeaveHub design tokens.
 *
 * The palette is drawn from the material itself — indigo dye for the brand,
 * raw flax and undyed cotton for surfaces, copper for accents. Everything the
 * UI renders references these names rather than raw hex values.
 */

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        /* Indigo — the dye every denim mill in the catalogue runs. */
        brand: {
          50: '#f2f5f9',
          100: '#e3eaf2',
          200: '#c7d5e5',
          300: '#9db4ce',
          400: '#6c8db2',
          500: '#4a6d95',
          600: '#2f4763',
          700: '#28394f',
          800: '#1f2b3b',
          900: '#161e29',
          950: '#0d1319',
        },
        /* Copper — used sparingly for emphasis and calls to action. */
        accent: {
          50: '#fdf6f2',
          100: '#fae9df',
          200: '#f3d0bd',
          300: '#e9ae90',
          400: '#dc8760',
          500: '#c96a3f',
          600: '#b25430',
          700: '#94422a',
          800: '#783828',
          900: '#623024',
        },
        /* Warm, papery neutrals — undyed cloth rather than cold grey. */
        sand: {
          50: '#fbfaf7',
          100: '#f5f2ec',
          200: '#eae4d9',
          300: '#d9d0c0',
          400: '#bfb29c',
          500: '#a3937a',
          600: '#867760',
          700: '#6b5f4e',
          800: '#544b3f',
          900: '#3d3730',
        },
        ink: {
          DEFAULT: '#1b1815',
          soft: '#4a443d',
          muted: '#79716a',
        },
        success: { 50: '#f0f8f2', 100: '#dcf0e2', 500: '#3f8f5b', 600: '#347a4c', 700: '#2a6140' },
        warning: { 50: '#fdf8ed', 100: '#faedcf', 500: '#c9962f', 600: '#a87b22', 700: '#85601c' },
        danger: { 50: '#fdf3f2', 100: '#fae0dd', 500: '#c0483c', 600: '#a53a30', 700: '#862f28' },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Fraunces"', 'ui-serif', 'Georgia', 'Cambria', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      letterSpacing: {
        label: '0.08em',
      },
      boxShadow: {
        card: '0 1px 2px rgba(27,24,21,0.04), 0 4px 16px -6px rgba(27,24,21,0.10)',
        lift: '0 4px 8px -2px rgba(27,24,21,0.06), 0 16px 40px -12px rgba(27,24,21,0.18)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.6)',
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.25rem',
      },
      backgroundImage: {
        /* A faint woven texture for hero and section backgrounds. */
        weave:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cg fill='none' stroke='%23000' stroke-opacity='0.035' stroke-width='1'%3E%3Cpath d='M0 4h16M0 12h16M4 0v16M12 0v16'/%3E%3C/g%3E%3C/svg%3E\")",
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.97)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(100%)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        /* Voice-input level meter. */
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.35s cubic-bezier(0.22,1,0.36,1) both',
        'fade-in': 'fade-in 0.25s ease-out both',
        'scale-in': 'scale-in 0.2s cubic-bezier(0.22,1,0.36,1) both',
        'slide-up': 'slide-up 0.3s cubic-bezier(0.22,1,0.36,1) both',
        shimmer: 'shimmer 1.6s infinite',
        'pulse-ring': 'pulse-ring 1.4s cubic-bezier(0.24,0,0.38,1) infinite',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22,1,0.36,1)',
      },
    },
  },
  plugins: [],
};
