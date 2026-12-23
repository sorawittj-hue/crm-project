/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

// Colours live in src/index.css as light/dark pairs and flip on their own, so
// components never need a `dark:` twin. Status colours come in three steps:
// text (`good`), tint (`good-soft`) and solid with white text (`good-fill`).
const status = (name) => ({
  DEFAULT: token(name),
  soft: token(`${name}-soft`),
  fill: token(`${name}-fill`),
});

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Nova Sans"', 'system-ui', 'sans-serif'],
        display: ['"Nova Sans"', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: token('canvas'),
        surface: token('surface'),
        sunken: token('sunken'),
        line: { DEFAULT: token('line'), strong: token('line-strong') },
        ink: { DEFAULT: token('ink'), 2: token('ink-2'), 3: token('ink-3') },
        panel: { DEFAULT: token('panel'), accent: token('panel-accent') },
        brand: {
          DEFAULT: token('brand'),
          hover: token('brand-hover'),
          soft: token('brand-soft'),
        },
        'on-brand': token('on-brand'),
        action: { DEFAULT: token('action'), hover: token('action-hover') },
        alert: token('alert'),
        chart: { mid: token('chart-mid'), soft: token('chart-soft') },
        good: status('good'),
        warn: status('warn'),
        bad: status('bad'),
        stage: {
          lead: token('stage-lead'),
          contact: token('stage-contact'),
          proposal: token('stage-proposal'),
          negotiation: token('stage-negotiation'),
          won: token('stage-won'),
          lost: token('stage-lost'),
        },
      },
      borderColor: { DEFAULT: 'rgb(var(--c-line))' },
      ringColor: { DEFAULT: 'rgb(var(--c-brand))' },
      ringOffsetColor: { DEFAULT: 'rgb(var(--c-surface))' },
      borderRadius: {
        sm: '3px',
        DEFAULT: '5px',
        md: '6px',
        lg: '8px',
        xl: '10px',
        '2xl': '14px',
        '3xl': '16px',
      },
      boxShadow: {
        card: '0 1px 2px rgb(30 26 70 / 0.05), 0 6px 18px -8px rgb(30 26 70 / 0.10)',
        lift: '0 2px 4px rgb(30 26 70 / 0.06), 0 12px 24px -10px rgb(30 26 70 / 0.24)',
        pop: '0 12px 32px -8px rgb(20 20 45 / 0.22), 0 2px 6px rgb(20 20 45 / 0.08)',
        drag: '0 16px 32px -10px rgb(20 20 45 / 0.32)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
      },
      animation: { shimmer: 'shimmer 1.8s linear infinite' },
    },
  },
  plugins: [],
};
