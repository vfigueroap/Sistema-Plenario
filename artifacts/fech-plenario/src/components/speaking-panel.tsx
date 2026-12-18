import { liveQueryInterval } from "@/lib/realtime";
import { useMemo, useState } from "react";
import {
  useListSpeakingTurns,
  useRequestSpeakingTurn,
  useCreateCollectiveSpeakingTurn,
  useReorderSpeakingTurns,
  useUpdateSpeakingTurn,
  useControlSpeakingTurn,
  useDeleteSpeakingTurn,
  useListUnidadesAcademicas,
  getListUnidadesAcademicasQueryKey,
  getListSpeakingTurnsQueryKey,
  type SpeakingTurn,
  type AgendaPoint,
  type Member,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { SpeakingTimer } from "@/components/speaking-timer";
import { EditTurnDialog } from "@/components/edit-turn-dialog";
import { useRegularSpeakers } from "@/lib/regular-speakers";
import { ArrowUp, ArrowDown, Trash2, Check, ChevronsUpDown } from "lucide-react";

const CONSEJEROS_GROUP = "Consejeros FECh";
const NO_POINT = "none";
// La opción elegida se marca en tinta, nunca con el granate de la acción principal.
const SELECTED = "border-foreground bg-muted font-bold";

const CATEGORY_LABEL: Record<string, string> = {
  pleno: "Integrante del Pleno",
  base: "Estudiante de Base",
};

function statusBadge(status: string) {
  if (status === "hablando") return <Badge>Hablando</Badge>;
  if (status === "finalizada") return <Badge variant="outline">Finalizada</Badge>;
  return <Badge variant="secondary">En cola</Badge>;
}

function pointLabel(agenda: AgendaPoint[], id: number | null | undefined): string {
  if (id === null || id === undefined) return "Sin punto asignado";
  const p = agenda.find((a) => a.id === id);
  return p ? p.title : "Sin punto asignado";
}

function minutes(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, "0")}`;
}

export function SpeakingPanel({
  sessionId,
  agenda,
  isAdmin,
  members = [],
  currentUserId,
  speakingRoundOpen = false,
  speakingRoundAgendaPointId = null,
  highlightStart = false,
}: {
  /** Con una votación abierta, la acción principal de la pantalla es cerrarla: aquí nada va en granate. */
  highlightStart?: boolean;
  sessionId: number;
  agenda: AgendaPoint[];
  isAdmin: boolean;
  members?: Member[];
  currentUserId?: number;
  speakingRoundOpen?: boolean;
  speakingRoundAgendaPointId?: number | null;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: turns, isLoading, isError, refetch } = useListSpeakingTurns(sessionId, {
    query: {
      enabled: !!sessionId,
      // La actualización en vivo entrega los cambios al instante; el sondeo es el respaldo.
      refetchInterval: liveQueryInterval,
      queryKey: getListSpeakingTurnsQueryKey(sessionId),
    },
  });

  const requestTurn = useRequestSpeakingTurn();
  const createCollective = useCreateCollectiveSpeakingTurn();
  const reorderTurns = useReorderSpeakingTurns();
  const updateTurn = useUpdateSpeakingTurn();
  const controlTurn = useControlSpeakingTurn();
  const deleteTurn = useDeleteSpeakingTurn();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListSpeakingTurnsQueryKey(sessionId) });
  const fail = () =>
    toast({ title: "No se pudo completar la acción", description: "Revisa la conexión e intenta de nuevo.", variant: "destructive" });

  // Pedir la palabra (miembre)
  const [reqCategory, setReqCategory] = useState<"pleno" | "base">("pleno");

  // Agregar oradore (mesa)
  const [addMode, setAddMode] = useState<"member" | "name">("member");
  const [addMemberId, setAddMemberId] = useState<string>("");
  const [memberPickerOpen, setMemberPickerOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [addCategory, setAddCategory] = useState<"pleno" | "base">("pleno");
  const [addPoint, setAddPoint] = useState<string>(NO_POINT);
  const [addSeconds, setAddSeconds] = useState("60");

  // Palabra colectiva (mesa)
  const [collFaculty, setCollFaculty] = useState<string>("");
  const [collPoint, setCollPoint] = useState<string>(NO_POINT);

  const sortedTurns = useMemo(
    () => [...(turns ?? [])].sort((a, b) => a.position - b.position || a.id - b.id),
    [turns],
  );

  const activeTurns = sortedTurns.filter((t) => t.status !== "finalizada");
  const finishedTurns = sortedTurns.filter((t) => t.status === "finalizada");

  // Cada punto de la tabla tiene su propia cola ordenada.
  const groups = useMemo(() => {
    const byPoint = new Map<string, SpeakingTurn[]>();
    for (const t of activeTurns) {
      const key = t.agendaPointId == null ? NO_POINT : String(t.agendaPointId);
      const arr = byPoint.get(key) ?? [];
      arr.push(t);
      byPoint.set(key, arr);
    }
    const sortGroup = (arr: SpeakingTurn[]) =>
      [...arr].sort((a, b) => a.position - b.position || a.id - b.id);
    const ordered: { key: string; label: string; turns: SpeakingTurn[] }[] = [];
    for (const p of agenda) {
      const key = String(p.id);
      const arr = byPoint.get(key);
      if (arr) ordered.push({ key, label: p.title, turns: sortGroup(arr) });
    }
    const none = byPoint.get(NO_POINT);
    if (none) ordered.push({ key: NO_POINT, label: "Sin punto asignado", turns: sortGroup(none) });
    return ordered;
  }, [activeTurns, agenda]);

  // Granate solo para lo que sigue ahora: iniciar al primero de la cola, si no hay votación abierta.
  const primaryTurnId = highlightStart ? activeTurns[0]?.id : undefined;
  const myTurns = currentUserId ? activeTurns.filter((t) => t.userId === currentUserId) : [];

  // Catálogos administrativos: solo se descargan para la Mesa.
  const { data: unidades } = useListUnidadesAcademicas({ query: { enabled: isAdmin, queryKey: getListUnidadesAcademicasQueryKey() } });
  const { data: regularSpeakers } = useRegularSpeakers(isAdmin);
  const activeRegulars = (regularSpeakers ?? []).filter((r) => r.active);

  // Unidades académicas con la cantidad de consejeres de cada una (todo el grupo, no solo presentes).
  const consejeroFaculties = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of members) {
      if (m.group === CONSEJEROS_GROUP && m.faculty) {
        counts.set(m.faculty, (counts.get(m.faculty) ?? 0) + 1);
      }
    }
    return (unidades ?? [])
      .map((u) => [u.name, counts.get(u.name) ?? 0] as [string, number])
      .sort((a, b) => a[0].localeCompare(b[0]));
  }, [members, unidades]);

  const parsePoint = (v: string): number | null => (v === NO_POINT ? null : Number(v));

  const handleSelfRequest = () => {
    // La ronda es de un solo punto de la tabla; el servidor lo asigna igual, pero se envía por claridad.
    requestTurn.mutate(
      { id: sessionId, data: { category: reqCategory, agendaPointId: speakingRoundAgendaPointId ?? null } },
      {
        onSuccess: () => {
          invalidate();
          toast({ title: "Pediste la palabra" });
        },
        onError: () => toast({ title: "No se pudo pedir la palabra", description: "Intenta de nuevo.", variant: "destructive" }),
      },
    );
  };

  const handleAddIndividual = (e: React.FormEvent) => {
    e.preventDefault();
    const data: Parameters<typeof requestTurn.mutate>[0]["data"] = {
      category: addCategory,
      agendaPointId: parsePoint(addPoint),
      durationSeconds: Math.max(1, parseInt(addSeconds, 10) || 60),
    };
    if (addMode === "member" && addCategory === "pleno") {
      if (!addMemberId) {
        toast({ title: "Selecciona une miembre", variant: "destructive" });
        return;
      }
      data.userId = Number(addMemberId);
    } else {
      if (!addName.trim()) {
        toast({ title: "Ingresa un nombre", variant: "destructive" });
        return;
      }
      data.speakerName = addName.trim();
    }
    requestTurn.mutate(
      { id: sessionId, data },
      {
        onSuccess: () => {
          invalidate();
          setAddName("");
          setAddMemberId("");
          toast({ title: "Oradore agregade a la cola" });
        },
        onError: () => toast({ title: "No se pudo agregar", description: "Intenta de nuevo.", variant: "destructive" }),
      },
    );
  };

  const handleCollective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collFaculty) {
      toast({ title: "Selecciona una unidad académica", variant: "destructive" });
      return;
    }
    createCollective.mutate(
      { id: sessionId, data: { faculty: collFaculty, agendaPointId: parsePoint(collPoint) } },
      {
        onSuccess: () => {
          invalidate();
          toast({ title: "Palabra colectiva creada" });
        },
        onError: () => toast({ title: "No hay consejeres de esa unidad", variant: "destructive" }),
      },
    );
  };

  const control = (turnId: number, action: "grant" | "start" | "pause" | "finish") => {
    controlTurn.mutate({ turnId, data: { action } }, { onSuccess: invalidate, onError: fail });
  };

  const adjustSeconds = (turn: SpeakingTurn, delta: number) => {
    const next = Math.max(1, turn.durationSeconds + delta);
    updateTurn.mutate({ turnId: turn.id, data: { durationSeconds: next } }, { onSuccess: invalidate, onError: fail });
  };

  const move = (groupTurns: SpeakingTurn[], index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= groupTurns.length) return;
    const ids = groupTurns.map((t) => t.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorderTurns.mutate({ id: sessionId, data: { orderedIds: ids } }, { onSuccess: invalidate, onError: fail });
  };

  const remove = (turnId: number) => {
    deleteTurn.mutate({ turnId }, { onSuccess: invalidate, onError: fail });
  };

  const renderTurnRow = (turn: SpeakingTurn, index: number, groupTurns: SpeakingTurn[]) => {
    const isLive = !!turn.startedAt;
    const speaking = turn.status === "hablando";
    return (
      <li key={turn.id} className={cn("py-3", speaking && "-mx-3 bg-muted px-3")}>
        <div className="flex items-start gap-3">
          <span className="w-8 shrink-0 font-display text-xl font-bold leading-tight tabular-nums">{String(index + 1).padStart(2, "0")}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium leading-tight">{turn.label}</span>
              {statusBadge(turn.status)}
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {CATEGORY_LABEL[turn.category] ?? turn.category}
              {turn.kind === "colectiva" && turn.faculty ? ` · ${turn.faculty}` : ""}
              {turn.kind === "colectiva" ? ` · ${turn.participants.length} consejeres` : ""}
            </p>
            {turn.kind === "colectiva" && turn.participants.length > 0 && (
              <p className="mt-1 text-sm text-muted-foreground">{turn.participants.map((p) => p.displayName).join(", ")}</p>
            )}
          </div>
          <div className="text-right">
            <SpeakingTimer turn={turn} className="text-xl" />
            <p className="text-xs text-muted-foreground tabular-nums">de {minutes(turn.durationSeconds)}</p>
          </div>
        </div>

        {isAdmin && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {!speaking && (
              <Button size="sm" variant="outline" onClick={() => control(turn.id, "grant")}>Otorgar</Button>
            )}
            {isLive ? (
              <Button size="sm" variant="outline" onClick={() => control(turn.id, "pause")}>Pausar</Button>
            ) : (
              <Button size="sm" variant={turn.id === primaryTurnId ? "default" : "outline"} onClick={() => control(turn.id, "start")}>Iniciar</Button>
            )}
            <Button size="sm" variant="outline" onClick={() => control(turn.id, "finish")}>Finalizar</Button>
            <Button size="sm" variant="ghost" aria-label={`Quitar 30 segundos a ${turn.label}`} onClick={() => adjustSeconds(turn, -30)}>−30 s</Button>
            <Button size="sm" variant="ghost" aria-label={`Agregar 30 segundos a ${turn.label}`} onClick={() => adjustSeconds(turn, 30)}>+30 s</Button>
            <div className="ml-auto flex items-center">
              <EditTurnDialog turn={turn} members={members} sessionId={sessionId} />
              <Button size="icon" variant="ghost" aria-label={`Subir a ${turn.label} en la cola`} onClick={() => move(groupTurns, index, -1)} disabled={index === 0}>
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button size="icon" variant="ghost" aria-label={`Bajar a ${turn.label} en la cola`} onClick={() => move(groupTurns, index, 1)} disabled={index === groupTurns.length - 1}>
                <ArrowDown aria-hidden="true" />
              </Button>
              <Button size="icon" variant="ghost" aria-label={`Quitar a ${turn.label} de la cola`} onClick={() => remove(turn.id)}>
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </li>
    );
  };

  const pointSelect = (id: string, value: string, onChange: (v: string) => void) => (
    <div className="space-y-1">
      <Label htmlFor={id}>Punto de la tabla</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}><SelectValue placeholder="Sin punto asignado" /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_POINT}>Sin punto asignado</SelectItem>
          {agenda.map((p) => (
            <SelectItem key={p.id} value={String(p.id)}>{p.title}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <section aria-labelledby="pedir-palabra" className="space-y-3 border-b pb-6">
          <h3 id="pedir-palabra" className="text-lg font-bold">Pedir la palabra</h3>
          {!speakingRoundOpen && (
            <p className="border bg-muted px-3 py-2 text-sm">
              La ronda de palabras está cerrada. Podrás pedir la palabra cuando la Mesa la abra.
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="req-category">Categoría</Label>
              <Select value={reqCategory} onValueChange={(v) => setReqCategory(v as "pleno" | "base")} disabled={!speakingRoundOpen}>
                <SelectTrigger id="req-category"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pleno">Integrante del Pleno</SelectItem>
                  <SelectItem value="base">Estudiante de Base</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium leading-none">Punto de la tabla</p>
              <p className="flex min-h-11 items-center border bg-muted px-3 text-sm">
                {speakingRoundOpen ? pointLabel(agenda, speakingRoundAgendaPointId) : "La ronda no está abierta"}
              </p>
            </div>
          </div>
          <Button onClick={handleSelfRequest} disabled={requestTurn.isPending || !speakingRoundOpen || myTurns.length > 0} className="w-full sm:w-auto">
            Pedir la palabra
          </Button>
          {myTurns.length > 0 && <p className="text-sm text-muted-foreground">Ya estás en la cola, así que no puedes pedirla otra vez.</p>}
          {myTurns.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Estás en la cola:
              {myTurns.map((t) => {
                const g = groups.find((gr) => gr.turns.some((x) => x.id === t.id));
                const pos = g ? g.turns.findIndex((x) => x.id === t.id) + 1 : 0;
                return ` lugar ${pos} (${pointLabel(agenda, t.agendaPointId)})`;
              }).join(";")}
            </p>
          )}
        </section>
      )}

      <section aria-labelledby="cola-palabra" className="space-y-4">
        <h3 id="cola-palabra" className="text-lg font-bold">Cola de oradores</h3>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Cargando la cola de oradores…</p>
        ) : isError ? (
          <div role="alert" className="border p-4 text-sm">
            <p className="font-medium">No se pudo cargar la cola de oradores.</p>
            <p className="text-muted-foreground">Puede ser un corte de conexión.</p>
            <Button size="sm" variant="outline" className="mt-3" onClick={() => refetch()}>Reintentar</Button>
          </div>
        ) : groups.length === 0 ? (
          <p className="border border-dashed p-4 text-sm text-muted-foreground">
            No hay oradores en la cola. {isAdmin ? "Agrégales abajo o espera que pidan la palabra." : speakingRoundOpen ? "Pide la palabra arriba para entrar." : ""}
          </p>
        ) : (
          groups.map((group) => (
            <div key={group.key}>
              <p className="flex items-baseline justify-between gap-2 border-b-2 border-foreground pb-1 text-sm font-bold">
                <span>{group.label}</span>
                <span className="font-normal tabular-nums text-muted-foreground">
                  {group.turns.length} {group.turns.length === 1 ? "oradore" : "oradores"}
                </span>
              </p>
              <ul className="divide-y">{group.turns.map((turn, i) => renderTurnRow(turn, i, group.turns))}</ul>
            </div>
          ))
        )}
      </section>

      {isAdmin && (
        <div className="space-y-3">
          <details open className="border-t pt-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-base font-bold">Agregar oradore</summary>
            <form onSubmit={handleAddIndividual} className="mt-2 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="add-category">Categoría</Label>
                  <Select
                    value={addCategory}
                    onValueChange={(v) => {
                      const c = v as "pleno" | "base";
                      setAddCategory(c);
                      // Las personas de base no son miembres registrades: se ingresa el nombre.
                      if (c === "base") {
                        setAddMode("name");
                        setAddMemberId("");
                      }
                    }}
                  >
                    <SelectTrigger id="add-category"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pleno">Integrante del Pleno</SelectItem>
                      <SelectItem value="base">Estudiante de Base</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="add-seconds">Duración en segundos</Label>
                  <Input id="add-seconds" type="number" min={1} value={addSeconds} onChange={(e) => setAddSeconds(e.target.value)} />
                </div>
              </div>
              {addCategory === "pleno" && (
                <fieldset>
                  <legend className="mb-1 text-sm font-medium">Quién habla</legend>
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" size="sm" aria-pressed={addMode === "member"} className={addMode === "member" ? SELECTED : undefined} onClick={() => setAddMode("member")}>
                      Miembre
                    </Button>
                    <Button type="button" variant="outline" size="sm" aria-pressed={addMode === "name"} className={addMode === "name" ? SELECTED : undefined} onClick={() => setAddMode("name")}>
                      Nombre libre
                    </Button>
                  </div>
                </fieldset>
              )}
              {addCategory === "pleno" && addMode === "member" ? (
                <div className="space-y-1">
                  <Label htmlFor="add-member">Miembre</Label>
                  <Popover open={memberPickerOpen} onOpenChange={setMemberPickerOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        id="add-member"
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={memberPickerOpen}
                        className="w-full justify-between font-normal"
                      >
                        <span className={cn("truncate", !addMemberId && "text-muted-foreground")}>
                          {addMemberId
                            ? members.find((m) => String(m.id) === addMemberId)?.displayName ?? "Selecciona une miembre"
                            : "Buscar miembre"}
                        </span>
                        <ChevronsUpDown className="ml-2 opacity-50" aria-hidden="true" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Escribe un nombre" />
                        <CommandList>
                          <CommandEmpty>No se encontraron miembres.</CommandEmpty>
                          <CommandGroup>
                            {[...members]
                              .sort((a, b) => a.displayName.localeCompare(b.displayName))
                              .map((m) => (
                                <CommandItem
                                  key={m.id}
                                  value={m.displayName}
                                  onSelect={() => {
                                    setAddMemberId(String(m.id) === addMemberId ? "" : String(m.id));
                                    setMemberPickerOpen(false);
                                  }}
                                >
                                  <Check className={cn("mr-2 h-4 w-4", addMemberId === String(m.id) ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                                  {m.displayName}
                                </CommandItem>
                              ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="add-name">Nombre de quien habla</Label>
                    <Input id="add-name" value={addName} onChange={(e) => setAddName(e.target.value)} />
                  </div>
                  {activeRegulars.length > 0 && (
                    <div className="space-y-1">
                      <Label htmlFor="add-regular">O un interviniente regular</Label>
                      <Select value="" onValueChange={setAddName}>
                        <SelectTrigger id="add-regular"><SelectValue placeholder="Elegir de la lista" /></SelectTrigger>
                        <SelectContent>
                          {activeRegulars.map((r) => (
                            <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}
              {pointSelect("add-point", addPoint, setAddPoint)}
              <Button type="submit" variant="outline" disabled={requestTurn.isPending} className="w-full">Agregar a la cola</Button>
            </form>
          </details>

          <details className="border-t pt-3">
            <summary className="flex min-h-11 cursor-pointer items-center text-base font-bold">Palabra colectiva de consejeres</summary>
            <form onSubmit={handleCollective} className="mt-2 space-y-3">
              <p className="text-sm text-muted-foreground">
                Reúne a las consejerías de una misma unidad académica en un solo reloj, de 3 minutos por defecto.
              </p>
              <div className="space-y-1">
                <Label htmlFor="coll-faculty">Unidad académica</Label>
                <Select value={collFaculty} onValueChange={setCollFaculty}>
                  <SelectTrigger id="coll-faculty"><SelectValue placeholder="Elegir unidad" /></SelectTrigger>
                  <SelectContent>
                    {consejeroFaculties.length === 0 ? (
                      <SelectItem value="__none" disabled>No hay consejeres registrades</SelectItem>
                    ) : (
                      consejeroFaculties.map(([fac, count]) => (
                        <SelectItem key={fac} value={fac}>{fac} ({count})</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              {pointSelect("coll-point", collPoint, setCollPoint)}
              <Button type="submit" variant="outline" disabled={createCollective.isPending || !collFaculty} className="w-full">Armar palabra colectiva</Button>
            </form>
          </details>
        </div>
      )}

      {finishedTurns.length > 0 && (
        <section aria-labelledby="palabra-finalizadas">
          <h3 id="palabra-finalizadas" className="mb-1 text-sm font-bold">Intervenciones finalizadas ({finishedTurns.length})</h3>
          <ul className="divide-y border-y">
            {finishedTurns.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-x-3 py-2 text-sm text-muted-foreground">
                <span className="min-w-0 flex-1 truncate text-foreground">{t.label}</span>
                <span className="tabular-nums">{minutes(t.elapsedSeconds)}</span>
                <span className="max-w-40 truncate">{pointLabel(agenda, t.agendaPointId)}</span>
                {isAdmin && (
                  <>
                    <EditTurnDialog turn={t} members={members} sessionId={sessionId} />
                    <Button size="icon" variant="ghost" aria-label={`Quitar la intervención de ${t.label}`} onClick={() => remove(t.id)}>
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
