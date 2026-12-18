import type { AttendanceList } from "@workspace/api-client-react";
import { AttendanceByGroup } from "@/components/attendance-by-group";
import { AttendanceHemicycle } from "@/components/attendance-hemicycle";
import { LiveRoster } from "@/components/live-roster";

export function AttendanceSection({ attendance }: { attendance: AttendanceList | undefined }) {
  const present = attendance?.present ?? [];
  const absent = [...(attendance?.absent ?? []), ...(attendance?.checkedOut ?? [])];

  return (
    <section aria-labelledby="asistencia-titulo">
      <h2 id="asistencia-titulo" className="mb-3 text-xl font-bold">Asistencia</h2>
      {!attendance ? (
        <p role="status" className="text-muted-foreground">Cargando la asistencia…</p>
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-6">
            <AttendanceHemicycle present={present} absent={absent} />
            <AttendanceByGroup present={present} absent={absent} />
          </div>
          <LiveRoster present={present} checkedOut={attendance.checkedOut} />
        </div>
      )}
    </section>
  );
}
