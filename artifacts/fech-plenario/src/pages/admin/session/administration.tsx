import { useRef, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useUpdateSession,
  useDeleteSession,
  exportAttendance,
  exportResults,
  exportMatrix,
  getGetSessionQueryKey,
  type AttendanceList,
  type SessionDetail,
  type Topic,
} from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EditVotesDialog } from "@/components/edit-votes-dialog";
import { SessionResources } from "@/components/session-resources";
import { useToast } from "@/hooks/use-toast";
import { AttendanceEditDialog } from "./attendance-edit-dialog";

function toDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function downloadCsv(data: { headers: string[]; rows: string[][] }, filename: string) {
  const quote = (value: string) => `"${String(value).replaceAll('"', '""')}"`;
  const csv = [data.headers, ...data.rows].map((row) => row.map(quote).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

const EXPORTS = [
  { tipo: "attendance", titulo: "Asistencia", desc: "Nómina con modalidad y ponderación", run: exportAttendance, file: "Asistencia" },
  { tipo: "results", titulo: "Resultados", desc: "Cada moción con su veredicto", run: exportResults, file: "Resultados" },
  { tipo: "matrix", titulo: "Matriz de votos", desc: "Quién votó qué, en filas y columnas", run: exportMatrix, file: "Matriz_Votos" },
] as const;

// Se monta solo al abrirlo, así los campos parten siempre de los datos vigentes.
function EditSessionDialog({ session, onClose }: { session: SessionDetail; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateSession = useUpdateSession();
  const [title, setTitle] = useState(session.title);
  const [location, setLocation] = useState(session.location || "");
  const [scheduledAt, setScheduledAt] = useState(toDatetimeLocal(session.scheduledAt));
  const [meetingLink, setMeetingLink] = useState(session.meetingLink || "");

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    updateSession.mutate({
      id: session.id,
      data: {
        title,
        location: location || undefined,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        meetingLink: meetingLink.trim() || null,
      },
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(session.id) });
        onClose();
        toast({ title: "Datos de la sesión actualizados" });
      },
      onError: () => toast({ title: "No se pudieron guardar los datos", description: "Intenta de nuevo.", variant: "destructive" }),
    });
  };

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar datos de la sesión</DialogTitle>
          <DialogDescription>El enlace de la sesión es visible para todo el pleno.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="edit-title">Título</Label>
            <Input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-location">Lugar</Label>
            <Input id="edit-location" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-scheduledAt">Fecha y hora</Label>
            <Input id="edit-scheduledAt" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-meetingLink">Enlace de la sesión</Label>
            <Input id="edit-meetingLink" type="url" value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} placeholder="https://meet.google.com/..." />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={updateSession.isPending || !title}>{updateSession.isPending ? "Guardando…" : "Guardar cambios"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Todo lo que no se usa durante el pleno: datos, acta, exportaciones, correcciones y eliminación. */
export function Administration({ session, attendance, topics }: {
  session: SessionDetail;
  attendance: AttendanceList | undefined;
  topics: Topic[] | undefined;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const updateSession = useUpdateSession();
  const deleteSession = useDeleteSession();
  const { uploadFile, isUploading } = useUpload();
  const actaInput = useRef<HTMLInputElement>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [votesOpen, setVotesOpen] = useState(false);
  const [removeActa, setRemoveActa] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);

  const refreshSession = () => queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(session.id) });

  const handleActaSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast({ title: "Solo se permiten archivos PDF", variant: "destructive" });
      return;
    }
    const result = await uploadFile(file);
    if (!result) {
      toast({ title: "No se pudo subir el acta", description: "Intenta de nuevo.", variant: "destructive" });
      return;
    }
    updateSession.mutate({ id: session.id, data: { actaObjectPath: result.objectPath, actaFileName: file.name } }, {
      onSuccess: () => { refreshSession(); toast({ title: "Acta subida" }); },
      onError: () => toast({ title: "No se pudo guardar el acta", description: "El archivo se subió, pero no quedó asociado a la sesión.", variant: "destructive" }),
    });
  };

  const handleExport = async (item: (typeof EXPORTS)[number]) => {
    setExporting(item.tipo);
    try {
      downloadCsv(await item.run(session.id), `${item.file}_${session.id}`);
    } catch {
      toast({ title: "No se pudo exportar", description: "Intenta de nuevo.", variant: "destructive" });
    } finally {
      setExporting(null);
    }
  };

  return (
    <details className="border-t-2 border-foreground pt-2">
      <summary className="flex min-h-11 cursor-pointer select-none items-center text-xl font-bold">Administración de la sesión</summary>

      <div className="grid gap-8 pt-4 lg:grid-cols-2">
        <section aria-labelledby="adm-datos">
          <h3 id="adm-datos" className="mb-2 text-base font-bold">Datos de la sesión</h3>
          <dl className="mb-3 space-y-1 text-sm">
            <div className="flex gap-2"><dt className="text-muted-foreground">Título:</dt><dd>{session.title}</dd></div>
            <div className="flex gap-2"><dt className="text-muted-foreground">Lugar:</dt><dd>{session.location || "Sin lugar"}</dd></div>
            <div className="flex gap-2"><dt className="text-muted-foreground">Fecha:</dt><dd>{session.scheduledAt ? new Date(session.scheduledAt).toLocaleString("es-CL") : "Sin fecha"}</dd></div>
          </dl>
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>Editar datos</Button>
        </section>

        <section aria-labelledby="adm-acta">
          <h3 id="adm-acta" className="mb-2 text-base font-bold">Enlace y acta</h3>
          <p className="mb-3 text-sm text-muted-foreground">Visibles y descargables por todo el pleno.</p>
          <SessionResources meetingLink={session.meetingLink} actaObjectPath={session.actaObjectPath} actaFileName={session.actaFileName} className="mb-3" />
          {!session.meetingLink && !session.actaObjectPath && (
            <p className="mb-3 text-sm text-muted-foreground">Todavía no hay enlace ni acta. El enlace se agrega en «Editar datos».</p>
          )}
          <input ref={actaInput} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} aria-label="Archivo PDF del acta" onChange={handleActaSelected} />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={isUploading || updateSession.isPending} onClick={() => actaInput.current?.click()}>
              {isUploading ? "Subiendo…" : session.actaObjectPath ? "Reemplazar acta (PDF)" : "Subir acta (PDF)"}
            </Button>
            {session.actaObjectPath && (
              <Button variant="destructive" size="sm" disabled={updateSession.isPending} onClick={() => setRemoveActa(true)}>Eliminar acta</Button>
            )}
          </div>
        </section>

        <section aria-labelledby="adm-exportar">
          <h3 id="adm-exportar" className="mb-2 text-base font-bold">Exportar a planilla</h3>
          <ul className="divide-y border-y">
            {EXPORTS.map((item) => (
              <li key={item.tipo} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="font-medium">{item.titulo}</p>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </div>
                <Button variant="outline" size="sm" disabled={!!exporting} onClick={() => handleExport(item)}>
                  {exporting === item.tipo ? "Exportando…" : "Descargar"}<span className="sr-only">: {item.titulo}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="adm-correcciones">
          <h3 id="adm-correcciones" className="mb-2 text-base font-bold">Correcciones</h3>
          <p className="mb-3 text-sm text-muted-foreground">Para arreglar errores de registro. Ambas alteran datos ya guardados de la sesión.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setAttendanceOpen(true)}>Editar asistencia</Button>
            <Button variant="outline" size="sm" onClick={() => setVotesOpen(true)}>Editar votaciones</Button>
          </div>
        </section>

        <section aria-labelledby="adm-eliminar" className="border-t pt-6 lg:col-span-2">
          <h3 id="adm-eliminar" className="mb-2 text-base font-bold">Eliminar la sesión</h3>
          <p className="mb-3 max-w-prose text-sm text-muted-foreground">
            Borra la sesión con su asistencia, votaciones, turnos de palabra y tabla. No se puede deshacer.
          </p>
          <Button variant="destructive" size="sm" onClick={() => setDeleting(true)}>Eliminar sesión</Button>
        </section>
      </div>

      {editOpen && <EditSessionDialog session={session} onClose={() => setEditOpen(false)} />}
      <AttendanceEditDialog sessionId={session.id} attendance={attendance} open={attendanceOpen} onOpenChange={setAttendanceOpen} />
      <EditVotesDialog topics={(topics ?? []) as Topic[]} open={votesOpen} onOpenChange={setVotesOpen} />

      <ConfirmDialog
        open={removeActa}
        onOpenChange={setRemoveActa}
        title="¿Eliminar el acta de esta sesión?"
        description="El pleno dejará de poder descargarla. Puedes subir otra después."
        confirmLabel="Eliminar acta"
        pending={updateSession.isPending}
        onConfirm={() => updateSession.mutate({ id: session.id, data: { actaObjectPath: null, actaFileName: null } }, {
          onSuccess: () => { refreshSession(); toast({ title: "Acta eliminada" }); setRemoveActa(false); },
          onError: () => { setRemoveActa(false); toast({ title: "No se pudo eliminar el acta", variant: "destructive" }); },
        })}
      />

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`¿Eliminar la sesión «${session.title}»?`}
        description="Se borran también su asistencia, votaciones, turnos de palabra y tabla. Esta acción no se puede deshacer."
        confirmLabel="Eliminar sesión"
        pending={deleteSession.isPending}
        onConfirm={() => deleteSession.mutate({ id: session.id }, {
          onSuccess: () => { toast({ title: "Sesión eliminada" }); setLocation("/admin"); },
          onError: () => { setDeleting(false); toast({ title: "No se pudo eliminar la sesión", description: "Sigue existiendo. Intenta de nuevo.", variant: "destructive" }); },
        })}
      />
    </details>
  );
}
