export type EstamentoKey = "mesa" | "cosefech" | "consejero" | "cee" | "otro";
export type Shape = "star" | "triangle" | "circle" | "square" | "diamond";

/** Definición única de los estamentos. Comparten color a propósito (ver DESIGN.md): los distingue la forma. */
export const ESTAMENTOS: Record<EstamentoKey, { label: string; short: string; shape: Shape }> = {
  mesa: { label: "Mesa Directiva", short: "Mesa", shape: "star" },
  cosefech: { label: "COSEFECH", short: "COSEFECH", shape: "triangle" },
  consejero: { label: "Consejerías FECh", short: "Consejerías", shape: "circle" },
  cee: { label: "Centros de Estudiantes", short: "Centros", shape: "square" },
  otro: { label: "Otros", short: "Otros", shape: "diamond" },
};

export const ESTAMENTO_ORDER = Object.keys(ESTAMENTOS) as EstamentoKey[];

/** Valores de `users.group` que ofrecen los formularios de administración. */
export const GROUP_ORDER = ["CEE", "Consejeros FECh", "COSEFECH", "Mesa Directiva FECh"];

export function estamentoOf(group: string | null | undefined): EstamentoKey {
  if (!group) return "otro";
  if (group.startsWith("Mesa Directiva")) return "mesa";
  if (group === "COSEFECH") return "cosefech";
  if (group === "Consejeros FECh") return "consejero";
  if (group.startsWith("CE") || group.startsWith("Delegade")) return "cee";
  return "otro";
}

export type Person = { group: string | null; votingWeight: number };

export type GroupStat = {
  key: EstamentoKey;
  presentCount: number;
  totalCount: number;
  presentWeight: number;
  totalWeight: number;
};

export function buildGroupStats(present: Person[], absent: Person[]): GroupStat[] {
  const map = new Map<EstamentoKey, GroupStat>();

  const ensure = (key: EstamentoKey) => {
    let stat = map.get(key);
    if (!stat) {
      stat = { key, presentCount: 0, totalCount: 0, presentWeight: 0, totalWeight: 0 };
      map.set(key, stat);
    }
    return stat;
  };

  for (const p of present) {
    const stat = ensure(estamentoOf(p.group));
    stat.presentCount += 1;
    stat.totalCount += 1;
    stat.presentWeight += p.votingWeight;
    stat.totalWeight += p.votingWeight;
  }
  for (const a of absent) {
    const stat = ensure(estamentoOf(a.group));
    stat.totalCount += 1;
    stat.totalWeight += a.votingWeight;
  }

  return Array.from(map.values()).sort(
    (a, b) => ESTAMENTO_ORDER.indexOf(a.key) - ESTAMENTO_ORDER.indexOf(b.key),
  );
}
