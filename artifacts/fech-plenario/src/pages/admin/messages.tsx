import { liveQueryInterval } from "@/lib/realtime";
import { useState, useMemo } from "react";
import {
  useListAdminMessages,
  useSendMessage,
  useReviewMessageReply,
  useListSessions,
  useListMembers,
  getListAdminMessagesQueryKey,
  getListSessionsQueryKey,
  getListMembersQueryKey,
} from "@workspace/api-client-react";
import type { AdminMessage, AdminMessageRecipient } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { GROUP_ORDER, estamentoOf } from "@/lib/groups";
import { ShapeMark } from "@/components/shape-mark";
import {
  Send, Plus, X, CheckCircle2, XCircle, Clock, Users, Scale, AlertTriangle, MapPin, Wifi,
} from "lucide-react";

const TIPOS = [
  { value: "citacion", label: "Citación", desc: "Cita al pleno y pide responder si asistirá" },
  { value: "informativo", label: "Informativo", desc: "Aviso que no espera respuesta" },
] as const;


// Los errores del servidor traen la causa en el mensaje (incluye el código
// HTTP). Mostrarla es la diferencia entre "no se pudo" y saber que falta
// correr las migraciones.
function detalleError(err: unknown): string {
  const m = err instanceof Error ? err.message : "";
  return m ? m.slice(0, 200) : "Error desconocido";
}

function fecha(v: string | null | undefined) {
  if (!v) return "Fecha sin registrar";
  const d = new Date(v);
  return isNaN(d.getTime()) ? "Fecha sin registrar" : d.toLocaleString("es-CL", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

// ─── Redactar ────────────────────────────────────────────────────────────────

function Redactar({ onEnviado }: { onEnviado: () => void }) {
  const sessionsQuery = useListSessions({ query: { queryKey: getListSessionsQueryKey() } });
  const membersQuery = useListMembers({ query: { queryKey: getListMembersQueryKey() } });
  const { data: sessions } = sessionsQuery;
  const { data: members } = membersQuery;
  const enviar = useSendMessage();
  const { toast } = useToast();

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<"citacion" | "informativo">("citacion");
  const [sessionId, setSessionId] = useState<string>("ninguna");
  const [deadline, setDeadline] = useState("");
  // "todos" | "grupos" | "personas"
  const [modo, setModo] = useState<"todos" | "grupos" | "personas">("todos");
  const [grupos, setGrupos] = useState<string[]>([]);
  const [personas, setPersonas] = useState<number[]>([]);
  const [busca, setBusca] = useState("");

  const activos = useMemo(() => (members ?? []).filter((m) => m.active && m.rol === "miembro"), [members]);
  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return activos.filter((m) =>
      !q || m.displayName.toLowerCase().includes(q) || (m.faculty ?? "").toLowerCase().includes(q));
  }, [activos, busca]);

  const cuantos =
    modo === "todos" ? activos.length
    : modo === "grupos" ? activos.filter((m) => m.group && grupos.includes(m.group)).length
    : personas.length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    enviar.mutate(
      {
        data: {
          subject: subject.trim(),
          body: body.trim(),
          kind,
          sessionId: sessionId === "ninguna" ? null : Number(sessionId),
          replyDeadline: deadline ? new Date(deadline).toISOString() : null,
          ...(modo === "grupos" ? { groups: grupos } : {}),
          ...(modo === "personas" ? { userIds: personas } : {}),
        },
      },
      {
        onSuccess: (m) => {
          toast({ title: `Mensaje enviado a ${m.total ?? cuantos} destinatarios` });
          setSubject(""); setBody(""); setGrupos([]); setPersonas([]); setDeadline("");
          onEnviado();
        },
        onError: (err) => toast({
            title: "No se pudo enviar el mensaje",
            description: detalleError(err),
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-8 border-y border-border py-3">
      <h2 className="text-xl font-bold">Redactar mensaje</h2>
      {(sessionsQuery.isLoading || membersQuery.isLoading) && <p role="status">Cargando plenos e integrantes…</p>}
      {(sessionsQuery.isError || membersQuery.isError) && (
        <div role="alert" className="space-y-3">
          <p>No se pudieron cargar los plenos o la nómina de destinatarios.</p>
          <Button type="button" variant="outline" onClick={() => { void sessionsQuery.refetch(); void membersQuery.refetch(); }}>Reintentar</Button>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset className="min-w-0 space-y-2">
          <legend className="text-sm font-medium">Tipo de mensaje</legend>
          <div className="grid gap-1.5">
            {TIPOS.map((t) => (
              <button key={t.value} type="button" onClick={() => setKind(t.value)} aria-pressed={kind === t.value}
                className="min-h-11 cursor-pointer border border-input p-3 text-left hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-muted">
                <div className="text-sm font-semibold">{t.label}</div>
                <div className="text-xs leading-snug text-muted-foreground">{t.desc}</div>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="msg-session">Pleno al que se refiere</Label>
            <Select value={sessionId} onValueChange={setSessionId}>
              <SelectTrigger id="msg-session" className="rounded-none"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ninguna">Sin pleno asociado (extra-pleno)</SelectItem>
                {(sessions ?? []).map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>{s.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs leading-snug text-muted-foreground">
              Asociarlo a un pleno permite que las justificaciones aceptadas queden en su acta.
            </p>
          </div>
          {kind === "citacion" && (
            <div className="space-y-2">
              <Label htmlFor="msg-deadline">Plazo para responder</Label>
              <Input id="msg-deadline" type="datetime-local" className="rounded-none"
                value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
          )}
        </div>
      </div>

      <fieldset className="min-w-0 space-y-3">
        <legend className="text-sm font-medium">Destinatarios <span className="font-normal text-muted-foreground">· {cuantos} personas</span></legend>
        {members && !activos.length && <p className="text-sm text-muted-foreground">No hay miembres activos. Revisa la nómina en Integrantes.</p>}
        <div className="flex flex-wrap gap-1.5">
          {([["todos", "Todo el pleno"], ["grupos", "Por estamento"], ["personas", "Elegir personas"]] as const)
            .map(([k, l]) => (
              <button key={k} type="button" onClick={() => setModo(k)} aria-pressed={modo === k}
                className="min-h-11 cursor-pointer border border-input px-3 text-xs font-semibold hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-muted">
                {l}
              </button>
            ))}
        </div>

        {modo === "grupos" && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {GROUP_ORDER.map((g) => {
              const on = grupos.includes(g);
              const n = activos.filter((m) => m.group === g).length;
              return (
                <button key={g} type="button" aria-pressed={on}
                  onClick={() => setGrupos((p) => on ? p.filter((x) => x !== g) : [...p, g])}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 border border-input px-3 text-xs hover:bg-muted aria-pressed:border-foreground aria-pressed:font-semibold">
                  <ShapeMark estamento={estamentoOf(g)} />{g} <span className="tabular-nums text-muted-foreground">{n}</span>
                </button>
              );
            })}
          </div>
        )}

        {modo === "personas" && (
          <div className="space-y-2 pt-1">
            <div>
              <Label htmlFor="recipient-search">Buscar por nombre o facultad</Label>
              <Input id="recipient-search" className="mt-1" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
            <div className="max-h-52 overflow-y-auto border-y border-border">
              {members && !filtrados.length && <p className="py-3 text-sm">No hay coincidencias. Cambia la búsqueda.</p>}
              {filtrados.map((m) => {
                const on = personas.includes(m.id);
                return (
                  <label key={m.id}
                    className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2 border-b border-border px-3 py-3 text-sm last:border-b-0 hover:bg-muted">
                    <input type="checkbox" checked={on}
                      onChange={() => setPersonas((p) => on ? p.filter((x) => x !== m.id) : [...p, m.id])} />
                    <span className="flex-1">{m.displayName}</span>
                    <span className="text-xs text-muted-foreground">{m.faculty ?? m.group}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="msg-subject">Asunto</Label>
        <Input id="msg-subject" className="rounded-none" value={subject}
          onChange={(e) => setSubject(e.target.value)} placeholder="Ej: Citación al 5.º Pleno Ordinario" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="msg-body">Mensaje</Label>
        <Textarea id="msg-body" className="min-h-32 rounded-none" value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Escribe aquí el contenido. Lo verán en su panel al ingresar." />
      </div>

      <Button type="submit" className="rounded-none"
        disabled={enviar.isPending || !subject.trim() || !body.trim() || cuantos === 0}>
        <Send className="mr-2 h-4 w-4" />
        {enviar.isPending ? "Enviando…" : `Enviar a ${cuantos} destinatarios`}
      </Button>
    </form>
  );
}

// ─── Respuestas de un mensaje ────────────────────────────────────────────────

function Respuestas({ mensaje }: { mensaje: AdminMessage }) {
  const revisar = useReviewMessageReply();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const resolver = (r: AdminMessageRecipient, review: "aceptada" | "rechazada") => {
    revisar.mutate(
      { id: mensaje.id, userId: r.userId, data: { review } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAdminMessagesQueryKey() });
          toast({
            title: review === "aceptada"
              ? `Justificación aceptada para ${r.name}`
              : `Justificación rechazada para ${r.name}`,
          });
        },
        onError: (err) => toast({
          title: "No se pudo resolver la justificación",
          description: detalleError(err),
          variant: "destructive",
        }),
      },
    );
  };

  const dest = mensaje.recipients ?? [];
  const justificadas = dest.filter((d) => d.reply === "justificada");
  const presenciales = dest.filter((d) => d.reply === "presencial");
  const enLinea = dest.filter((d) => d.reply === "online");
  const sinResponder = dest.filter((d) => d.reply === null || d.reply === undefined);

  return (
    <div className="space-y-4">
      {justificadas.length > 0 && (
        <div>
          <h3 className="mb-3 text-lg font-bold">
            Justificaciones ({justificadas.length})
          </h3>
          <div className="divide-y divide-border">
            {justificadas.map((r) => (
              <div key={r.userId} className="py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold">{r.name}</span>
                  <span className="text-xs text-muted-foreground">{fecha(r.repliedAt)}</span>
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {r.group} {r.faculty && `· ${r.faculty}`} · ponderación {r.weight}
                </div>
                {r.replyReason && (
                  <p className="mt-3 break-words text-sm leading-relaxed">
                    {r.replyReason}
                  </p>
                )}
                {r.review === "pendiente" || r.review === null ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" aria-label={"Aceptar justificación de " + r.name}
                      disabled={revisar.isPending} onClick={() => resolver(r, "aceptada")}>
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> Aceptar
                    </Button>
                    <Button size="sm" variant="outline" aria-label={"Rechazar justificación de " + r.name}
                      disabled={revisar.isPending} onClick={() => resolver(r, "rechazada")}>
                      <XCircle className="mr-1.5 h-3.5 w-3.5" /> Rechazar
                    </Button>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs font-semibold">
                      {r.review === "aceptada" ? "Aceptada" : "Rechazada"}
                    </span>
                    <button type="button" aria-label={"Cambiar resolución de " + r.name} disabled={revisar.isPending} className="min-h-11 cursor-pointer text-xs font-semibold text-primary underline"
                      onClick={() => resolver(r, r.review === "aceptada" ? "rechazada" : "aceptada")}>
                      Cambiar
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-3">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <MapPin className="h-3.5 w-3.5" /> Presencial ({presenciales.length})
            </div>
            <div className="flex flex-wrap gap-1">
              {presenciales.length === 0
                ? <span className="text-xs text-muted-foreground">Nadie todavía.</span>
                : presenciales.map((r) => (
                    <span key={r.userId} className="border border-border px-2 py-1 text-xs">
                      {r.name}
                    </span>
                  ))}
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Wifi className="h-3.5 w-3.5" /> En línea ({enLinea.length})
            </div>
            <div className="flex flex-wrap gap-1">
              {enLinea.length === 0
                ? <span className="text-xs text-muted-foreground">Nadie todavía.</span>
                : enLinea.map((r) => (
                    <span key={r.userId} className="border border-border px-2 py-1 text-xs">
                      {r.name}
                    </span>
                  ))}
            </div>
          </div>
        </div>
        <div>
          <div className="mb-2 text-sm font-semibold">
            Sin responder ({sinResponder.length})
          </div>
          <div className="flex flex-wrap gap-1">
            {sinResponder.length === 0
              ? <span className="text-xs text-muted-foreground">Todes respondieron.</span>
              : sinResponder.map((r) => (
                  <span key={r.userId} className="border border-border px-2 py-1 text-xs text-muted-foreground">
                    {r.name}
                  </span>
                ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function AdminMessages() {
  const { data: mensajes, isLoading, isError, refetch } = useListAdminMessages({
    query: { refetchInterval: liveQueryInterval, queryKey: getListAdminMessagesQueryKey() },
  });
  const queryClient = useQueryClient();
  const [redactando, setRedactando] = useState(false);

  const pendientes = (mensajes ?? []).reduce((n, m) => n + (m.pendientesRevision ?? 0), 0);

  return (
    <AppLayout>
      <div className="space-y-8">
        <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">Mensajería plenaria</h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              Citaciones y avisos al pleno, con sus respuestas.
            </p>
          </div>
          <Button aria-expanded={redactando} onClick={() => setRedactando((v) => !v)}>
            {redactando ? <><X className="mr-2 h-4 w-4" /> Cancelar</> : <><Plus className="mr-2 h-4 w-4" /> Nuevo mensaje</>}
          </Button>
        </div>

        {pendientes > 0 && (
          <div className="flex items-start gap-3 border-y border-border py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="text-sm">
              <b>
                {pendientes} justificación{pendientes !== 1 ? "es" : ""} por revisar
              </b>
              <p className="text-xs text-muted-foreground">
                Aceptar una justificación deja la etiqueta en el acta. No cambia el quórum:
                la persona sigue contando como ausente.
              </p>
            </div>
          </div>
        )}

        {redactando && <Redactar onEnviado={() => {
          setRedactando(false);
          queryClient.invalidateQueries({ queryKey: getListAdminMessagesQueryKey() });
        }} />}

        {isLoading ? (
          <p role="status">Cargando mensajes enviados…</p>
        ) : isError && !mensajes ? (
          <div role="alert" className="space-y-3">
            <p>No se pudieron cargar los mensajes enviados.</p>
            <Button variant="outline" onClick={() => void refetch()}>Reintentar</Button>
          </div>
        ) : (mensajes ?? []).length === 0 ? (
          <div className="border-t border-border py-3">
            <p className="font-semibold">No has enviado mensajes todavía</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Usa «Nuevo mensaje» para citar al pleno o enviar un aviso.
            </p>
          </div>
        ) : (
          <section className="divide-y divide-border border-y border-border">
            <h2 className="py-3 text-xl font-bold">Mensajes enviados</h2>
            {(mensajes ?? []).map((m) => {
              return (
                <details key={m.id}>
                  <summary className="min-h-11 cursor-pointer py-3 hover:bg-muted">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground">
                          {m.kind === "citacion" ? "Citación" : "Informativo"}
                        </span>
                        <span className="break-words text-lg font-bold">{m.subject}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>{fecha(m.createdAt)}</span>
                        {m.sessionTitle
                          ? <span className="font-semibold">{m.sessionTitle}</span>
                          : <span>Extra-pleno</span>}
                        <span className="flex items-center gap-1"><Users className="h-3 w-3" />{m.total} destinatarios</span>
                        {m.replyDeadline && (
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />Plazo {fecha(m.replyDeadline)}</span>
                        )}
                      </div>
                    </div>
                    {m.kind === "citacion" && (
                      <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
                        <span>
                          {m.presenciales} presencial
                        </span>
                        <span>
                          {m.online} en línea
                        </span>
                        <span>
                          {m.justificadas} justifican
                        </span>
                        <span>
                          {m.sinResponder} sin responder
                        </span>
                        {(m.pendientesRevision ?? 0) > 0 && (
                          <span>
                            {m.pendientesRevision} por revisar
                          </span>
                        )}
                      </div>
                    )}
                  </summary>
                  <div className="space-y-8 border-t border-border py-3">
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                      {m.body}
                    </p>
                    {m.kind === "citacion" && (
                      <div className="flex flex-wrap items-center gap-2 border-y border-border py-3 text-sm">
                        <Scale className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Ponderación comprometida</span>
                        <b className="tabular-nums">{(m.pesoConfirmado ?? 0).toFixed(2)}</b>
                        <span className="text-xs text-muted-foreground">
                          Proyección, no asistencia registrada
                        </span>
                      </div>
                    )}
                    {m.kind === "citacion"
                      ? <Respuestas mensaje={m} />
                      : (
                        <div>
                          <div className="mb-2 text-sm font-semibold">
                            Leído por {m.leidos} de {m.total}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {(m.recipients ?? []).map((r) => (
                              <span key={r.userId} className="border border-border px-2 py-1 text-xs">
                                {r.name} · {r.readAt ? "Leído" : "Sin leer"}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                </details>
              );
            })}
          </section>
        )}
      </div>
    </AppLayout>
  );
}
