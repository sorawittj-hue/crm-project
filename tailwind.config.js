import plugin from 'tailwindcss/plugin';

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
  // On a phone a hover style sticks after the tap, so hover is for a mouse only
  future: { hoverOnlyWhenSupported: true },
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
        side: token('side'),
        lane: token('lane'),
        tint: token('tint'),
        sunken: token('sunken'),
        line: { DEFAULT: token('line'), strong: token('line-strong') },
        ink: { DEFAULT: token('ink'), 2: token('ink-2'), 3: token('ink-3') },
        panel: token('panel'),
        brand: {
          DEFAULT: token('brand'),
          hover: token('brand-hover'),
          soft: token('brand-soft'),
          ink: token('brand-ink'),
        },
        'on-brand': token('on-brand'),
        alert: token('alert'),
        chart: { DEFAULT: token('chart'), mid: token('chart-mid'), soft: token('chart-soft') },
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
      ringColor: { DEFAULT: 'rgb(var(--c-brand-ink))' },
      ringOffsetColor: { DEFAULT: 'rgb(var(--c-surface))' },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
        lg: '10px',
        xl: '12px',
        '2xl': '16px',
        '3xl': '20px',
      },
      boxShadow: {
        card: '0 1px 2px rgb(34 28 16 / 0.07)',
        lift: '0 1px 2px rgb(34 28 16 / 0.05), 0 8px 20px -10px rgb(34 28 16 / 0.18)',
        pop: '0 16px 40px -12px rgb(34 28 16 / 0.20), 0 2px 6px rgb(34 28 16 / 0.05)',
        drag: '0 18px 36px -12px rgb(34 28 16 / 0.28)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
        // Waits a moment, so a page that is ready at once never flashes its placeholder
        appear: { from: { opacity: 0 }, to: { opacity: 1 } },
        grow: { from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } },
      },
      animation: {
        shimmer: 'shimmer 1.8s linear infinite',
        appear: 'appear 0.2s ease-out 0.15s both',
        grow: 'grow 0.6s cubic-bezier(0.16, 1, 0.3, 1) both',
      },
    },
  },
  // `touch:` is for fingers, whatever the screen size
  plugins: [plugin(({ addVariant }) => addVariant('touch', '@media (pointer: coarse)'))],
};
