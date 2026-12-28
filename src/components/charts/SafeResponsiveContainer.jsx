import { Children, cloneElement, isValidElement, useLayoutEffect, useRef, useState } from 'react';

/** The same numbers for people who cannot see the chart. `table`: { head: [name, …], rows: [[name, …]] } */
function ChartTable({ label, table }) {
  return (
    <table className="sr-only">
      <caption>{label}</caption>
      <thead><tr>{table.head.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>
        {table.rows.map(([name, ...cells], i) => (
          <tr key={i}><th scope="row">{name}</th>{cells.map((cell, n) => <td key={n}>{cell}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

export default function SafeResponsiveContainer({ children, label, table }) {
  const containerRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = containerRef.current;
    if (!element) return undefined;

    const updateSize = () => {
      const rect = element.getBoundingClientRect();
      const nextSize = {
        width: Math.floor(rect.width),
        height: Math.floor(rect.height),
      };

      setSize((currentSize) => {
        if (currentSize.width === nextSize.width && currentSize.height === nextSize.height) {
          return currentSize;
        }

        return nextSize;
      });
    };

    updateSize();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }

    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const canRenderChart = size.width > 0 && size.height > 0;
  const sizedChildren = Children.map(children, (child) => {
    if (!isValidElement(child)) return child;
    return cloneElement(child, {
      width: size.width,
      height: size.height,
      // One picture with a name. The arrow keys still move the tooltip.
      ...(label && { role: 'img', 'aria-label': label }),
    });
  });

  return (
    <div className="relative h-full min-h-0 w-full min-w-0">
      <div ref={containerRef} className="h-full w-full">
        {canRenderChart ? sizedChildren : null}
      </div>
      {table && <ChartTable label={label} table={table} />}
    </div>
  );
}
