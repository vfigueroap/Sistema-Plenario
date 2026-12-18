interface Breakdown {
  favor: number;
  contra: number;
  abstención: number;
  sinVoto: number;
  ausente: number;
  total: number;
}

interface Candidate {
  candidateId: number;
  name: string;
  weight: number;
  count: number;
  percentage: number;
}

const OPTIONS = [
  { key: "favor", label: "A favor", fill: "bg-favor" },
  { key: "contra", label: "En contra", fill: "bg-contra" },
  { key: "abstención", label: "Abstención", fill: "bg-abstencion" },
  { key: "sinVoto", label: "Sin voto", fill: "bg-foreground/50" },
  { key: "ausente", label: "Ausente", fill: "bg-border" },
] as const;

export function CandidateResultsBar({ candidates }: { candidates: Candidate[] }) {
  if (!candidates.length) return <p className="text-sm text-muted-foreground">No hay candidaturas registradas.</p>;
  const sorted = [...candidates].sort((a, b) => b.weight - a.weight);
  return (
    <ul className="divide-y divide-border">
      {sorted.map((candidate) => (
        <li key={candidate.candidateId} className="space-y-2 py-3">
          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
            <span className="break-words font-medium">{candidate.name}</span>
            <span className="tabular-nums text-muted-foreground">
              {candidate.weight.toFixed(2)} de ponderación · {candidate.count} votos ({candidate.percentage.toFixed(1)}%)
            </span>
          </div>
          <div aria-hidden className="h-2 overflow-hidden bg-muted">
            <div style={{ width: candidate.percentage + "%" }} className="h-full bg-foreground" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ResultsLegend({ percentages, size = "xs" }: { percentages: Breakdown; size?: "xs" | "sm" }) {
  return (
    <div className="space-y-3">
      <dl className={"grid grid-cols-2 gap-3 border-y border-border py-3 sm:grid-cols-5 " + (size === "sm" ? "text-sm" : "text-xs")}>
        {OPTIONS.map(({ key, label, fill }) => (
          <div key={key}>
            <dt className="flex items-center gap-2 font-semibold"><span aria-hidden className={"size-2 shrink-0 " + fill} />{label}</dt>
            <dd className="tabular-nums">{percentages[key].toFixed(2)}% del total</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">La mayoría absoluta exige superar el 50% del total habilitado para votar.</p>
    </div>
  );
}

export function ResultsBar({ percentages }: { percentages?: Breakdown }) {
  if (!percentages) return <p className="text-sm text-muted-foreground">Esta votación no tiene resultados registrados.</p>;
  return (
    <div className="space-y-3">
      <div aria-hidden className="flex h-4 w-full overflow-hidden bg-muted">
        {OPTIONS.map(({ key, fill }) => (
          <div key={key} style={{ width: percentages[key] + "%" }} className={fill} />
        ))}
      </div>
      <ResultsLegend percentages={percentages} />
    </div>
  );
}

export function MyVoteBadge({ myVote, attended }: { myVote: string | null; attended: boolean }) {
  const label = OPTIONS.find(({ key }) => key === myVote)?.label ?? (myVote || (attended ? "No votó" : "Ausente"));
  return <span className="inline-block max-w-full break-words border border-border px-2 py-1 text-xs font-medium">{label}</span>;
}
