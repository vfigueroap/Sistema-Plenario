import { Check, Minus } from "lucide-react";

// Fracción de la ponderación total necesaria para sesionar y votar.
// REVISAR contra los Estatutos de la FECh antes de darlo por definitivo.
export const QUORUM_MINIMO = 0.6;

/**
 * Quórum en ponderación, con el mínimo marcado sobre la barra y las personas aparte.
 * El estado se dice con palabras, no con color.
 */
export function QuorumMeter({
  presente,
  total,
  minimo,
  personas,
  grande = false,
}: {
  presente: number;
  total: number;
  /** Fracción de la ponderación total exigida para sesionar. Ej: 0.6 */
  minimo: number;
  personas: { presentes: number; retirades: number; ausentes: number };
  grande?: boolean;
}) {
  const exigido = total * minimo;
  const hayQuorum = total > 0 && presente >= exigido;
  const pct = total > 0 ? Math.min(presente / total, 1) * 100 : 0;
  const falta = Math.max(exigido - presente, 0);

  return (
    <div>
      <p className="font-display tabular-nums">
        <span className={`font-bold leading-none ${grande ? "text-[56px] md:text-[96px]" : "text-[40px] md:text-[56px]"}`}>
          {presente.toFixed(2)}
        </span>
        <span className={`ml-2 text-muted-foreground ${grande ? "text-2xl" : "text-lg"}`}>de {total.toFixed(2)} de ponderación</span>
      </p>

      <div className="relative mt-3 h-3 border bg-muted" aria-hidden="true">
        <div className="h-full bg-foreground" style={{ width: `${pct}%` }} />
        <div className="absolute -bottom-1 -top-1 w-0.5 bg-foreground" style={{ left: `${minimo * 100}%` }} />
      </div>

      <p className={`mt-3 flex items-center gap-2 font-bold ${grande ? "text-3xl" : "text-lg"}`}>
        {hayQuorum ? <Check className="h-5 w-5 shrink-0" aria-hidden="true" /> : <Minus className="h-5 w-5 shrink-0" aria-hidden="true" />}
        {hayQuorum ? "Hay quórum" : "Sin quórum"}
      </p>
      <p className={`text-muted-foreground ${grande ? "text-xl" : "text-sm"}`}>
        Mínimo para sesionar: {(minimo * 100).toFixed(0)} % de la ponderación, {exigido.toFixed(2)}.
        {!hayQuorum && total > 0 && ` Faltan ${falta.toFixed(2)}.`}
      </p>

      <dl className={`mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t pt-3 ${grande ? "text-xl" : "text-sm"}`}>
        <div className="flex gap-1.5"><dt className="text-muted-foreground">Personas presentes:</dt><dd className="font-semibold tabular-nums">{personas.presentes}</dd></div>
        {personas.retirades > 0 && (
          <div className="flex gap-1.5"><dt className="text-muted-foreground">Retirades:</dt><dd className="font-semibold tabular-nums">{personas.retirades}</dd></div>
        )}
        <div className="flex gap-1.5"><dt className="text-muted-foreground">Ausentes:</dt><dd className="font-semibold tabular-nums">{personas.ausentes}</dd></div>
      </dl>
    </div>
  );
}
