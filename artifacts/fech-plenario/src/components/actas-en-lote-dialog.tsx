import { useRef, useState } from "react";
import { CheckCircle2, CircleAlert, FileUp, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useUpdateSession, getListSessionsQueryKey, type Session } from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

type Estado = "pendiente" | "subiendo" | "listo" | "omitido" | "error";
type Fila = { nombre: string; estado: Estado; detalle: string };

const fechaDelNombre = (nombre: string): string | null => {
  const m = /(\d{2})-(\d{2})-(\d{4})/.exec(nombre);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};

const fechaDeLaSesion = (iso: string): string | null => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago" }).format(date);
};

export function ActasEnLoteDialog({ sessions }: { sessions: Session[] }) {
  const [open, setOpen] = useState(false);
  const [filas, setFilas] = useState<Fila[]>([]);
  const [trabajando, setTrabajando] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const { uploadFile } = useUpload();
  const updateSession = useUpdateSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const marcar = (indice: number, cambio: Partial<Fila>) =>
    setFilas((actual) => actual.map((f, i) => (i === indice ? { ...f, ...cambio } : f)));

  const procesar = async (archivos: File[]) => {
    const ordenados = [...archivos].sort((a, b) => a.name.localeCompare(b.name, "es"));
    setFilas(ordenados.map((f) => ({ nombre: f.name, estado: "pendiente", detalle: "En espera" })));
    setTrabajando(true);
    const sesionesConActa = new Set(sessions.filter((s) => s.actaObjectPath).map((s) => s.id));
    let subidas = 0;
    for (let i = 0; i < ordenados.length; i++) {
      const archivo = ordenados[i];
      const fecha = fechaDelNombre(archivo.name);
      if (!archivo.name.toLowerCase().endsWith(".pdf")) {
        marcar(i, { estado: "error", detalle: "No es un PDF" });
        continue;
      }
      if (!fecha) {
        marcar(i, { estado: "error", detalle: "El nombre no trae la fecha en formato DD-MM-AAAA" });
        continue;
      }
      const sesion = sessions.find((s) => s.scheduledAt && fechaDeLaSesion(s.scheduledAt) === fecha);
      if (!sesion) {
        marcar(i, { estado: "error", detalle: `No hay una sesión del ${fecha.split("-").reverse().join("-")}` });
        continue;
      }
      if (sesionesConActa.has(sesion.id)) {
        marcar(i, { estado: "omitido", detalle: `${sesion.title} ya tiene un acta, no se reemplazó` });
        continue;
      }
      marcar(i, { estado: "subiendo", detalle: `Subiendo a ${sesion.title}` });
      const resultado = await uploadFile(archivo).catch(() => null);
      if (!resultado) {
        marcar(i, { estado: "error", detalle: "No se pudo subir el archivo. Vuelve a seleccionarlo para reintentar." });
        continue;
      }
      try {
        await updateSession.mutateAsync({
          id: sesion.id,
          data: { actaObjectPath: resultado.objectPath, actaFileName: archivo.name },
        });
        sesionesConActa.add(sesion.id);
        subidas++;
        marcar(i, { estado: "listo", detalle: `Subida a ${sesion.title}` });
      } catch {
        marcar(i, { estado: "error", detalle: "El archivo se subió, pero no se pudo asociar a la sesión. Puedes volver a seleccionarlo." });
      }
    }
    await queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
    setTrabajando(false);
    toast({ title: subidas === 1 ? "1 acta subida" : `${subidas} actas subidas` });
  };

  return (
    <Dialog open={open} onOpenChange={(abierto) => !trabajando && setOpen(abierto)}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <FileUp className="mr-2 h-4 w-4" /> Subir actas en lote
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Subir actas en lote</DialogTitle>
          <DialogDescription>
            Selecciona varios PDF a la vez. Cada archivo se asocia solo a la sesión cuya fecha aparece en su nombre
            con el formato DD-MM-AAAA. Las sesiones que ya tienen acta no se tocan.
          </DialogDescription>
        </DialogHeader>
        <input
          ref={entrada}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={(e) => {
            const archivos = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (archivos.length > 0) void procesar(archivos);
          }}
        />
        <Button onClick={() => entrada.current?.click()} disabled={trabajando}>
          {trabajando ? <Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
          {trabajando ? "Procesando archivos…" : "Elegir los PDF"}
        </Button>
        {filas.length > 0 && (
          <ul aria-live="polite" className="divide-y divide-border border-y border-border text-sm">
            {filas.map((f, i) => (
              <li key={i} className="flex items-start gap-2 py-3">
                {f.estado === "listo" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                ) : f.estado === "error" || f.estado === "omitido" ? (
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <Loader2 className={`mt-0.5 h-4 w-4 shrink-0 text-muted-foreground ${f.estado === "subiendo" ? "motion-safe:animate-spin" : ""}`} />
                )}
                <div className="min-w-0">
                  <div className="break-words font-medium">{f.nombre}</div>
                  <div className="text-xs text-muted-foreground">{f.detalle}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
