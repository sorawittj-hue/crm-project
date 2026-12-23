/** Tick style shared by every chart. */
export const axis = { fill: 'var(--chart-axis)', fontSize: 12 };

/** Smallest round number at or above `value` that splits into four even steps. */
export function niceMax(value) {
  if (!(value > 0)) return 4;
  const step = value / 4;
  const unit = 10 ** Math.floor(Math.log10(step));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].find((n) => n * unit >= step) * unit * 4;
}
