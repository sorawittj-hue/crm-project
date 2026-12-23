/** Three rising bars: a pipeline deepening in colour as deals get closer to closing. */
export default function Logo({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <rect width="28" height="28" rx="7" fill="rgb(var(--c-panel))" />
      <rect x="6" y="15" width="4" height="7" rx="1" fill="#4596A3" />
      <rect x="12" y="11" width="4" height="11" rx="1" fill="#8FDCE6" />
      <rect x="18" y="6" width="4" height="16" rx="1" fill="#FFFFFF" />
    </svg>
  );
}
