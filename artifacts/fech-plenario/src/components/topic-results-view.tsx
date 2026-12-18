import { CandidateResultsBar, ResultsBar } from "@/components/results-bar";
import { Button } from "@/components/ui/button";
import { liveQueryInterval } from "@/lib/realtime";
import { useGetTopicResults, getGetTopicResultsQueryKey } from "@workspace/api-client-react";

export function TopicResultsView({ topicId }: { topicId: number }) {
  const { data: results, isLoading, isError, refetch } = useGetTopicResults(topicId, {
    query: { refetchInterval: liveQueryInterval, queryKey: getGetTopicResultsQueryKey(topicId) },
  });

  if (isLoading) return <p role="status" className="py-3 text-sm">Cargando escrutinio…</p>;
  // Con datos previos, un sondeo fallido no debe borrar el escrutinio.
  if (isError && !results) return (
    <div role="alert" className="space-y-3 py-3">
      <p>No se pudo cargar el escrutinio.</p>
      <Button variant="outline" onClick={() => void refetch()}>Reintentar</Button>
    </div>
  );
  if (!results) return <p className="py-3 text-sm">El escrutinio aún no está disponible. Vuelve a consultar al cerrar la votación.</p>;

  return (
    <div className="mt-4 space-y-3">
      {results.type === "candidato" ? (
        <>
          <CandidateResultsBar candidates={results.candidates ?? []} />
          <dl className="grid grid-cols-2 gap-3 border-t border-border py-3 text-sm tabular-nums md:grid-cols-4">
            <div><dt className="font-semibold text-abstencion">Abstención</dt><dd>{(results.abstenciónWeight ?? 0).toFixed(2)}</dd></div>
            <div><dt className="font-semibold">Sin voto</dt><dd>{(results.sinVotoWeight ?? 0).toFixed(2)}</dd></div>
            <div><dt className="font-semibold">Ausente</dt><dd>{(results.ausenteWeight ?? 0).toFixed(2)}</dd></div>
            <div><dt className="font-semibold">Personas que votaron</dt><dd>{results.votedCount ?? 0} de {results.eligibleCount ?? 0}</dd></div>
          </dl>
        </>
      ) : <ResultsBar percentages={results.percentages} />}
    </div>
  );
}
