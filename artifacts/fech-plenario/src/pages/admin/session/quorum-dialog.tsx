import type { AttendanceList } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { QuorumMeter } from "@/components/quorum-meter";
import { AttendanceHemicycle } from "@/components/attendance-hemicycle";
import { useViewport } from "@/hooks/use-viewport";
import { QUORUM_MINIMO } from "./shared";

/**
 * Quórum para proyectar. No recibe el código de la sesión: lo proyectado aquí
 * lo ve toda la sala, y el código no debe verse hasta que la Mesa lo muestre.
 */
export function QuorumDialog({ open, onOpenChange, title, attendance, stale = false, onCloseAutoFocus }: {
  onCloseAutoFocus?: (event: Event) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  attendance: AttendanceList | undefined;
  stale?: boolean;
}) {
  const viewport = useViewport();
  const absent = [...(attendance?.absent ?? []), ...(attendance?.checkedOut ?? [])];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="flex h-[94vh] w-[98vw] max-w-[98vw] flex-col gap-3 p-5 sm:max-w-[98vw]">
        <DialogHeader>
          <DialogTitle className="text-2xl">Quórum de la sesión: {title}</DialogTitle>
        </DialogHeader>
        {attendance && stale && <p role="alert" className="text-xl font-medium text-abstencion">Dato sin actualizar: falló la última consulta de asistencia.</p>}
        {!attendance ? (
          <p role="status" className="text-xl">Quórum no disponible: la asistencia no se pudo cargar. Cierra esta ventana y reintenta.</p>
        ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 items-center gap-8 overflow-y-auto md:grid-cols-2">
          <QuorumMeter
            grande
            presente={attendance?.presentWeight ?? 0}
            total={attendance?.totalWeight ?? 0}
            minimo={QUORUM_MINIMO}
            personas={{ presentes: attendance?.present.length ?? 0, retirades: attendance?.checkedOut.length ?? 0, ausentes: attendance?.absent.length ?? 0 }}
          />
          <div className="mx-auto w-full" style={{ maxWidth: Math.min(viewport.w * 0.44, viewport.h * 0.7) }}>
            <AttendanceHemicycle present={attendance?.present ?? []} absent={absent} grande />
          </div>
        </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
