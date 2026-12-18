import { ESTAMENTOS, type EstamentoKey } from "@/lib/groups";

function points(cx: number, cy: number, radii: number[], n: number): string {
  return Array.from({ length: n }, (_, i) => {
    const ang = (2 * Math.PI * i) / n - Math.PI / 2;
    const r = radii[i % radii.length];
    return `${(cx + r * Math.cos(ang)).toFixed(2)},${(cy + r * Math.sin(ang)).toFixed(2)}`;
  }).join(" ");
}

/** Forma del estamento dentro de un <svg>. Relleno: presente. Contorno: ausente. */
export function EstamentoShape({ estamento, x, y, r, filled = true }: {
  estamento: EstamentoKey; x: number; y: number; r: number; filled?: boolean;
}) {
  const style = {
    className: filled ? "fill-estamento stroke-estamento" : "fill-card stroke-estamento",
    strokeWidth: r * 0.18,
  };
  switch (ESTAMENTOS[estamento].shape) {
    case "circle": return <circle cx={x} cy={y} r={r * 0.85} {...style} />;
    case "square": return <rect x={x - r * 0.75} y={y - r * 0.75} width={r * 1.5} height={r * 1.5} {...style} />;
    case "triangle": return <polygon points={points(x, y + r * 0.15, [r], 3)} {...style} />;
    case "star": return <polygon points={points(x, y, [r * 1.05, r * 0.5], 10)} {...style} />;
    case "diamond": return <polygon points={points(x, y, [r], 4)} {...style} />;
  }
}

/** La forma en línea con el texto. Decorativa: el nombre del estamento va siempre escrito al lado. */
export function ShapeMark({ estamento, size = 14, filled }: { estamento: EstamentoKey; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" className="shrink-0" aria-hidden="true">
      <EstamentoShape estamento={estamento} x={0} y={0} r={10} filled={filled} />
    </svg>
  );
}
