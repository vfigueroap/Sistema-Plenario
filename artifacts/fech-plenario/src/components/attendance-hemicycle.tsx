import { ESTAMENTOS, buildGroupStats, type EstamentoKey, type Person } from "@/lib/groups";
import { EstamentoShape, ShapeMark } from "@/components/shape-mark";

type Seat = { x: number; y: number; ang: number; r: number };

function layout(total: number, rows: number, rIn: number, rOut: number, cx: number, cy: number) {
  const dr = rows > 1 ? (rOut - rIn) / (rows - 1) : 0;
  const radii = Array.from({ length: rows }, (_, i) => rIn + dr * i);
  const sum = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map((r) => Math.max(1, Math.round((total * r) / sum)));
  let diff = total - counts.reduce((a, b) => a + b, 0);
  for (let i = counts.length - 1; diff !== 0; i = (i - 1 + counts.length) % counts.length) {
    const step = diff > 0 ? 1 : -1;
    if (counts[i] + step >= 1) {
      counts[i] += step;
      diff -= step;
    }
  }
  const seats: Seat[] = [];
  radii.forEach((r, i) => {
    const c = counts[i];
    for (let k = 0; k < c; k++) {
      const ang = c === 1 ? Math.PI / 2 : Math.PI - (Math.PI * k) / (c - 1);
      seats.push({ x: cx + r * Math.cos(ang), y: cy - r * Math.sin(ang), ang, r });
    }
  });
  seats.sort((a, b) => b.ang - a.ang || a.r - b.r);
  const spacing = Math.PI * radii[0] / Math.max(counts[0] - 1, 1);
  const seatR = 0.4 * Math.min(dr || spacing, spacing);
  return { seats, seatR };
}

/** Hemiciclo: cada forma es una persona. Relleno, presente. Contorno, ausente. */
export function AttendanceHemicycle({
  present,
  absent,
  grande = false,
}: {
  present: Person[];
  absent: Person[];
  grande?: boolean;
}) {
  const stats = buildGroupStats(present, absent);
  const total = stats.reduce((s, g) => s + g.totalCount, 0);
  if (total === 0) return <p className="text-sm text-muted-foreground">Todavía no hay miembres registrades.</p>;

  // Nunca más filas que personas: con menos asientos que filas el reparto no termina.
  const rows = Math.min(total, total <= 30 ? 3 : total <= 60 ? 4 : total <= 90 ? 5 : 6);
  const W = 400;
  const pad = 14;
  const rOut = W / 2 - pad;
  const rIn = rOut * 0.46;
  const cx = W / 2;
  const cy = rOut + pad;
  const { seats, seatR } = layout(total, rows, rIn, rOut, cx, cy);

  let cursor = 0;
  const items: { seat: Seat; key: EstamentoKey; filled: boolean }[] = [];
  for (const g of stats) {
    for (let i = 0; i < g.totalCount; i++) {
      items.push({ seat: seats[cursor++], key: g.key, filled: i < g.presentCount });
    }
  }

  const presentes = present.length;
  const pct = Math.round((presentes / total) * 100);

  return (
    <figure className="m-0 flex w-full flex-col items-center">
      <svg
        viewBox={`0 0 ${W} ${cy + pad}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Asistencia por estamento: ${presentes} de ${total} personas presentes, ${pct} por ciento.`}
      >
        {items.map(({ seat, key, filled }, i) => (
          <EstamentoShape key={i} estamento={key} x={seat.x} y={seat.y} r={seatR * 1.15} filled={filled} />
        ))}
        <text x={cx} y={cy - rIn * 0.3} textAnchor="middle" fontSize={rIn * 0.62} fontWeight="700" className="fill-foreground" fontFamily="inherit">
          {presentes}
        </text>
        <text x={cx} y={cy - rIn * 0.04} textAnchor="middle" fontSize={rIn * 0.19} className="fill-muted-foreground" fontFamily="inherit">
          de {total} presentes
        </text>
      </svg>

      <figcaption className={`mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1.5 ${grande ? "text-lg" : "text-sm"}`}>
        {stats.map((g) => (
          <span key={g.key} className="flex items-center gap-1.5">
            <ShapeMark estamento={g.key} size={grande ? 20 : 14} />
            <span className="font-medium">{ESTAMENTOS[g.key].short}</span>
            <span className="tabular-nums text-muted-foreground">{g.presentCount} de {g.totalCount}</span>
          </span>
        ))}
      </figcaption>
      <p className={`mt-1 text-muted-foreground ${grande ? "text-base" : "text-xs"}`}>
        Cada forma es una persona. Relleno, presente. Contorno, ausente.
      </p>
    </figure>
  );
}
