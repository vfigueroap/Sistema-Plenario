import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCreateTopic, getListTopicsQueryKey, type AgendaPoint } from "@workspace/api-client-react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

// Divisiones de votación. El valor es el `users.group` que habilita; sin selección vota el pleno completo.
// La Mesa Directiva queda fuera a propósito.
const ESTAMENTO_OPTIONS = [
  { value: "CEE", label: "Centros de Estudiantes (Delegades)" },
  { value: "Consejeros FECh", label: "Consejerías" },
  { value: "COSEFECH", label: "COSEFECH" },
];

export function NewTopicForm({ sessionId, agenda }: { sessionId: number; agenda: AgendaPoint[] }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createTopic = useCreateTopic();

  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [pointId, setPointId] = useState("");
  const [type, setType] = useState<"mocion" | "candidato">("mocion");
  const [multiVote, setMultiVote] = useState(false);
  const [weighted, setWeighted] = useState(true);
  const [weightSource, setWeightSource] = useState<"normal" | "alt">("normal");
  const [votesPerVoter, setVotesPerVoter] = useState("1");
  const [candidates, setCandidates] = useState<string[]>([""]);
  const [estamentos, setEstamentos] = useState<string[]>([]);

  // Una moción de pleno completo siempre es ponderada.
  const forcedWeighted = type === "mocion" && estamentos.length === 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return;
    const isCandidato = type === "candidato";
    const names = candidates.map((c) => c.trim()).filter(Boolean);
    if (isCandidato && names.length < 1) {
      toast({ title: "Agrega al menos une candidate", variant: "destructive" });
      return;
    }
    const isMulti = isCandidato && multiVote;
    createTopic.mutate({
      id: sessionId,
      data: {
        title,
        detail: detail.trim() || null,
        agendaPointId: pointId ? Number(pointId) : null,
        type,
        candidateMode: isCandidato ? (isMulti ? "multiple" : "single") : null,
        weighted: weighted || (!isCandidato && estamentos.length === 0),
        weightSource: weighted && estamentos.length > 0 ? weightSource : "normal",
        votesPerVoter: isMulti ? Math.max(1, parseInt(votesPerVoter, 10) || 1) : 1,
        candidates: isCandidato ? names : [],
        estamentos,
      },
    }, {
      onSuccess: () => {
        setTitle("");
        setDetail("");
        setPointId("");
        setType("mocion");
        setMultiVote(false);
        setWeighted(true);
        setWeightSource("normal");
        setVotesPerVoter("1");
        setCandidates([""]);
        setEstamentos([]);
        queryClient.invalidateQueries({ queryKey: getListTopicsQueryKey(sessionId) });
        toast({ title: "Moción creada" });
      },
      onError: () => toast({ title: "No se pudo crear la moción", description: "Revisa los datos e intenta de nuevo.", variant: "destructive" }),
    });
  };

  return (
    <details className="mt-6 border-y">
      <summary className="flex min-h-11 cursor-pointer select-none items-center gap-2 text-base font-bold">
        <Plus className="h-4 w-4" aria-hidden="true" /> Nueva moción
      </summary>
      <form onSubmit={submit} className="space-y-4 pb-4 pt-2">
        <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
          <div className="space-y-1">
            <Label htmlFor="nt-title">Título</Label>
            <Input id="nt-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          {agenda.length > 0 && (
            <div className="space-y-1">
              <Label htmlFor="nt-point">Punto de la tabla</Label>
              <Select value={pointId || "none"} onValueChange={(v) => setPointId(v === "none" ? "" : v)}>
                <SelectTrigger id="nt-point"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin punto de la tabla</SelectItem>
                  {agenda.map((p, i) => (
                    <SelectItem key={p.id} value={String(p.id)}>{i + 1}. {p.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="nt-detail">Detalle (opcional)</Label>
          <Textarea id="nt-detail" value={detail} onChange={(e) => setDetail(e.target.value)} rows={3} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="nt-type">Tipo de votación</Label>
            <Select value={type} onValueChange={(v) => setType(v as "mocion" | "candidato")}>
              <SelectTrigger id="nt-type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mocion">Moción (a favor, en contra, abstención)</SelectItem>
                <SelectItem value="candidato">Elección de candidaturas</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="nt-weight">Ponderación</Label>
            <Select value={weighted || forcedWeighted ? "weighted" : "flat"} onValueChange={(v) => setWeighted(v === "weighted")}>
              <SelectTrigger id="nt-weight"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="weighted">Ponderada (peso por miembre)</SelectItem>
                <SelectItem value="flat" disabled={forcedWeighted}>Simple (un voto, un valor)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {type === "candidato" && (
          <div className="space-y-3 border p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <Label htmlFor="nt-multi">Varias opciones por votante</Label>
                <p className="text-sm text-muted-foreground">
                  {multiVote
                    ? "Cada votante puede elegir varias opciones, una vez cada una. Los votos sin usar cuentan como abstención."
                    : "Cada votante elige une sole candidate."}
                </p>
              </div>
              <Switch id="nt-multi" checked={multiVote} onCheckedChange={setMultiVote} />
            </div>
            {multiVote && (
              <div className="space-y-1">
                <Label htmlFor="nt-votes">Votos por votante</Label>
                <Input id="nt-votes" type="number" min={1} value={votesPerVoter} onChange={(e) => setVotesPerVoter(e.target.value)} className="w-32" />
              </div>
            )}
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium">Candidaturas</legend>
              {candidates.map((c, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    aria-label={`Candidatura ${i + 1}`}
                    value={c}
                    onChange={(e) => setCandidates((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  <Button type="button" variant="ghost" size="icon" aria-label={`Quitar la candidatura ${i + 1}`} onClick={() => setCandidates((prev) => prev.filter((_, j) => j !== i))} disabled={candidates.length <= 1}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => setCandidates((prev) => [...prev, ""])}>
                <Plus aria-hidden="true" /> Agregar candidatura
              </Button>
            </fieldset>
          </div>
        )}

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Quiénes votan</legend>
          <p className="text-sm text-muted-foreground">Si no marcas ninguna división, vota el pleno completo (todas las personas presentes).</p>
          <div className="flex flex-wrap gap-2">
            {ESTAMENTO_OPTIONS.map((opt) => (
              <label key={opt.value} className="flex min-h-11 items-center gap-2 border-2 border-input bg-card px-3 text-sm has-[:checked]:border-foreground has-[:checked]:bg-muted">
                <input
                  type="checkbox"
                  checked={estamentos.includes(opt.value)}
                  onChange={() => setEstamentos((prev) => prev.includes(opt.value) ? prev.filter((n) => n !== opt.value) : [...prev, opt.value])}
                  className="h-5 w-5 accent-foreground"
                />
                {opt.label}
              </label>
            ))}
          </div>
        </fieldset>

        {weighted && estamentos.length > 0 && (
          <div className="space-y-1">
            <Label htmlFor="nt-source">Ponderación a usar</Label>
            <p className="text-sm text-muted-foreground">En votaciones por división puedes usar la ponderación alternativa de cada miembre.</p>
            <Select value={weightSource} onValueChange={(v) => setWeightSource(v as "normal" | "alt")}>
              <SelectTrigger id="nt-source" className="sm:w-72"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="normal">Ponderación normal</SelectItem>
                <SelectItem value="alt">Ponderación alternativa</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        <Button type="submit" disabled={createTopic.isPending || !title}>
          {createTopic.isPending ? "Creando…" : "Crear moción"}
        </Button>
      </form>
    </details>
  );
}
