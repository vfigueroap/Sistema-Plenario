export const COUNCIL_GROUP = "Consejeros FECh";

// Percentages in session_weights have four decimal places.
const COUNCIL_UNITS = 450_000;

export function distributeCouncilWeights(
  councillors: { id: number; active: boolean }[],
): Map<number, string> {
  const activeIds = councillors.filter((member) => member.active)
    .map((member) => member.id)
    .sort((a, b) => a - b);
  const weights = new Map(councillors.map((member) => [member.id, "0.0000"]));
  if (activeIds.length === 0) return weights;

  const base = Math.floor(COUNCIL_UNITS / activeIds.length);
  const remainder = COUNCIL_UNITS % activeIds.length;
  activeIds.forEach((id, index) => {
    const units = base + (index < remainder ? 1 : 0);
    weights.set(id, (units / 10_000).toFixed(4));
  });
  return weights;
}
