import { liveQueryInterval } from "@/lib/realtime";
import { useState } from "react";
import {
  useListMyMessages,
  useReplyMessage,
  useMarkMessageRead,
  getListMyMessagesQueryKey,
} from "@workspace/api-client-react";
import type { InboxMessage } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Clock, Send, AlertTriangle, FileText, MapPin, Wifi } from "lucide-react";

const MOTIVOS = [
  "Motivos académicos (evaluación o clase)",
  "Motivos de salud",
  "Motivos laborales",
  "Problema de conectividad o transporte",
  "Otro motivo",
];

type Respuesta = "presencial" | "online" | "justificada";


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
    day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function Responder({ mensaje }: { mensaje: InboxMessage }) {
  const responder = useReplyMessage();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState(MOTIVOS[0]);
  const [detalle, setDetalle] = useState("");

  const vencido = mensaje.replyDeadline
    ? new Date(mensaje.replyDeadline).getTime() < Date.now()
    : false;

  const enviar = (reply: Respuesta) => {
    responder.mutate(
      {
        id: mensaje.id,
        data: { reply, ...(reply === "justificada" ? { reason: `${motivo}. ${detalle.trim()}` } : {}) },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMyMessagesQueryKey() });
          toast({
            title: reply === "justificada"
              ? "Justificación enviada. Queda pendiente de revisión."
              : reply === "presencial"
                ? "Confirmaste asistencia presencial"
                : "Confirmaste asistencia en línea",
          });
          setAbierto(false);
          setDetalle("");
        },
        onError: (err) => toast({
          title: "No se pudo enviar la respuesta",
          description: detalleError(err),
          variant: "destructive",
        }),
      },
    );
  };

  // Ya respondió: se muestra el estado, con opción de cambiarlo si hay plazo.
  if (mensaje.reply) {
    const justifico = mensaje.reply === "justificada";
    const presencial = mensaje.reply === "presencial";
    return (
      <div className="border-t border-border py-3">
        <div className="flex items-start gap-2.5">
          {justifico ? <FileText className="mt-0.5 h-4 w-4 shrink-0" />
            : presencial ? <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
            : <Wifi className="mt-0.5 h-4 w-4 shrink-0" />}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold">
              {justifico ? "Justificaste tu inasistencia"
                : presencial ? "Confirmaste asistencia presencial"
                : "Confirmaste asistencia en línea"}
            </div>
            {mensaje.replyReason && (
              <p className="mt-1 break-words text-sm leading-relaxed text-muted-foreground">{mensaje.replyReason}</p>
            )}
            {justifico && (
              <div className="mt-2">
                <p className="text-xs font-semibold">
                  {mensaje.review === "aceptada" ? "Aceptada por la Mesa" : mensaje.review === "rechazada" ? "Rechazada" : "Pendiente de revisión"}
                </p>
                <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
                  Aceptada o no, sigues contando como ausente para el quórum. Lo que cambia es
                  cómo aparece en el acta.
                </p>
              </div>
            )}
            {!vencido && (
              <button type="button" className="mt-2 min-h-11 cursor-pointer text-xs font-semibold text-primary underline"
                onClick={() => setAbierto(true)}>
                Cambiar mi respuesta
              </button>
            )}
          </div>
        </div>
        {abierto && (
          <div className="mt-3 border-t pt-3">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline"
                disabled={responder.isPending} onClick={() => enviar("presencial")}>
                <MapPin className="mr-1.5 h-3.5 w-3.5" /> Presencial
              </Button>
              <Button size="sm" variant="outline"
                disabled={responder.isPending} onClick={() => enviar("online")}>
                <Wifi className="mr-1.5 h-3.5 w-3.5" /> En línea
              </Button>
              <Button size="sm" variant="outline" className="rounded-none"
                onClick={() => setAbierto(false)}>Cancelar</Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (vencido) {
    return (
      <div className="flex items-start gap-3 border-t border-border py-3">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="text-sm">
          <b>Plazo vencido</b>
          <p className="text-xs text-muted-foreground">
            El plazo cerró el {fecha(mensaje.replyDeadline)}. Habla con la Mesa si tu situación cambió.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-border py-3">
      <div className="text-sm font-bold">¿Asistirás a este pleno?</div>
      <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
        Tu respuesta le permite a la Mesa estimar el quórum. No reemplaza el registro de
        asistencia del día de la sesión.
      </p>
      {mensaje.replyDeadline && (
        <p className="mt-3 text-xs font-semibold">
          Plazo para responder: {fecha(mensaje.replyDeadline)}
        </p>
      )}

      {!abierto ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline"
            disabled={responder.isPending} onClick={() => enviar("presencial")}>
            <MapPin className="h-4 w-4" /> Asistiré presencialmente
          </Button>
          <Button variant="outline"
            disabled={responder.isPending} onClick={() => enviar("online")}>
            <Wifi className="h-4 w-4" /> Asistiré en línea
          </Button>
          <Button variant="outline" className="rounded-none" onClick={() => setAbierto(true)}>
            <FileText className="mr-2 h-4 w-4" /> No podré asistir
          </Button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor={"reason-" + mensaje.id}>Motivo</Label>
            <Select value={motivo} onValueChange={setMotivo}>
              <SelectTrigger id={"reason-" + mensaje.id} className="max-w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {MOTIVOS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={"reason-detail-" + mensaje.id}>Detalle para la Mesa Directiva</Label>
            <Textarea id={"reason-detail-" + mensaje.id} className="min-h-24" value={detalle}
              onChange={(e) => setDetalle(e.target.value)}
              placeholder="Explica brevemente tu situación." />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={responder.isPending || !detalle.trim()}
              onClick={() => enviar("justificada")}>
              <Send className="mr-2 h-4 w-4" /> Enviar justificación
            </Button>
            <Button variant="outline" className="rounded-none" onClick={() => setAbierto(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MemberMessages() {
  const { data: mensajes, isLoading, isError, refetch } = useListMyMessages({
    query: { refetchInterval: liveQueryInterval, queryKey: getListMyMessagesQueryKey() },
  });
  const marcarLeido = useMarkMessageRead();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const markRead = (id: number) => marcarLeido.mutate({ id }, {
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: getListMyMessagesQueryKey() }),
    onError: () => toast({ title: "No se pudo marcar el mensaje como leído", variant: "destructive" }),
  });

  const sinLeer = (mensajes ?? []).filter((m) => !m.readAt).length;
  const porResponder = (mensajes ?? []).filter(
    (m) => m.kind === "citacion" && !m.reply &&
      (!m.replyDeadline || new Date(m.replyDeadline).getTime() > Date.now()),
  ).length;

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-8">
        <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">Mensajería plenaria</h1>

        {porResponder > 0 && (
          <div className="flex items-start gap-3 border-b border-border pb-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="text-sm">
              <b>
                Tienes {porResponder} citación{porResponder !== 1 ? "es" : ""} sin responder
              </b>
              <p className="text-xs text-muted-foreground">
                Confirma tu asistencia o justifica tu inasistencia antes del plazo.
              </p>
            </div>
          </div>
        )}

        {isLoading ? (
          <p role="status">Cargando mensajes…</p>
        ) : isError && !mensajes ? (
          <div role="alert" className="space-y-3">
            <p>No se pudieron cargar tus mensajes.</p>
            <Button variant="outline" onClick={() => void refetch()}>Reintentar</Button>
          </div>
        ) : (mensajes ?? []).length === 0 ? (
          <div>
            <p className="font-semibold">No tienes mensajes</p>
            <p className="mt-1 text-sm text-muted-foreground">Aquí aparecerán los avisos y citaciones de la Mesa Directiva.</p>
          </div>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {(mensajes ?? []).map((m) => {
              return (
                <article key={m.id} className="space-y-3 py-3"
                  onMouseEnter={() => { if (!m.readAt && !marcarLeido.isPending) markRead(m.id); }}>
                  <header>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">
                        {m.kind === "citacion" ? "Citación" : "Informativo"}
                      </span>
                      {!m.readAt && (
                        <span className="text-xs font-semibold">
                          Sin leer
                        </span>
                      )}
                      <h2 className="break-words text-xl font-bold">{m.subject}</h2>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>{fecha(m.createdAt)}</span>
                      {m.sessionTitle
                        ? <span className="font-semibold">{m.sessionTitle}</span>
                        : <span>Extra-pleno</span>}
                    </div>
                  </header>
                  <div className="space-y-3">
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.body}</p>
                    {!m.readAt && (
                      <Button variant="outline" size="sm" disabled={marcarLeido.isPending}
                        onClick={() => markRead(m.id)}>
                        Marcar como leído
                      </Button>
                    )}
                    {m.kind === "citacion" && <Responder mensaje={m} />}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {sinLeer > 0 && (
          <p className="text-center text-xs text-muted-foreground">
            {sinLeer} mensaje{sinLeer !== 1 ? "s" : ""} sin leer
          </p>
        )}
      </div>
    </AppLayout>
  );
}
