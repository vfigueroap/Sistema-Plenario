export { QUORUM_MINIMO } from "@/components/quorum-meter";

/** Fase de la sesión: decide qué actividad ocupa el centro de la pantalla. */
export type Fase = "votacion" | "palabra" | "reposo" | "cerrada";

export const FASE_LABEL: Record<Fase, string> = {
  votacion: "Votación abierta",
  palabra: "Uso de la palabra",
  reposo: "Sin actividad en curso",
  cerrada: "Sesión cerrada",
};
