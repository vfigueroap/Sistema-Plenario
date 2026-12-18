import type { AdminHistorySession } from "@workspace/api-client-react";
import { ESTAMENTO_ORDER, estamentoOf, type EstamentoKey } from "@/lib/groups";

export const formatDate = (v: string | null | undefined): string | null => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d.toLocaleString("es-CL", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
};

export const formatShortDate = (v: string | null | undefined): string => {
  if (!v) return "Fecha sin publicar";
  const d = new Date(v);
  return isNaN(d.getTime()) ? "Fecha sin publicar" : d.toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });
};

export const hhmm = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
};

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

type VotoPropio = {
  sesion: string; fecha: string; mocion: string; sesionId: number;
  voto: string | null;     // null = estaba ausente
  aprobada: boolean | null;
};

export type MemberAttendance = {
  name: string; group: string | null; estamento: EstamentoKey;
  attended: number; total: number;
  presencial: number; online: number;
  sessions: { title: string; date: string; present: boolean; modality: "presencial" | "online" | null }[];
  votos: VotoPropio[];
  emitidos: number;   // mociones en que efectivamente votó
  votables: number;   // mociones en que pudo votar (estaba presente y era elegible)
};

export function buildAttendance(sessions: AdminHistorySession[]): MemberAttendance[] {
  const past = sessions.filter((s) => s.phase === "pasado");
  const map = new Map<string, MemberAttendance>();

  const nuevo = (name: string, group: string | null): MemberAttendance => ({
    name, group, estamento: estamentoOf(group),
    attended: 0, total: 0, presencial: 0, online: 0, sessions: [], votos: [], emitidos: 0, votables: 0,
  });

  for (const s of past) {
    const rows = [
      ...(s.attendees ?? []).map((a) => ({
        name: a.name, group: a.group ?? null, present: true,
        modality: (a.modality === "online" ? "online" : "presencial") as "presencial" | "online" | null,
      })),
      ...(s.absentees ?? []).map((a) => ({
        name: a.name, group: a.group ?? null, present: false, modality: null as "presencial" | "online" | null,
      })),
    ];
    for (const r of rows) {
      let e = map.get(r.name);
      if (!e) map.set(r.name, (e = nuevo(r.name, r.group)));
      e.total++;
      if (r.present) e.attended++;
      if (r.modality === "presencial") e.presencial++;
      if (r.modality === "online") e.online++;
      e.sessions.push({ title: s.title, date: formatShortDate(s.scheduledAt), present: r.present, modality: r.modality });
    }

    // Voto nominal por moción. Los ballots solo traen a quienes estaban
    // habilitades: una votación restringida a un estamento no aparece en el
    // registro de quien no podía votarla, que es lo correcto.
    for (const t of s.topics) {
      for (const b of t.ballots ?? []) {
        let e = map.get(b.name);
        if (!e) map.set(b.name, (e = nuevo(b.name, b.group ?? null)));
        const ausente = b.status === "absent";
        e.votos.push({
          sesion: s.title, sesionId: s.sessionId,
          fecha: formatShortDate(s.scheduledAt),
          mocion: t.title,
          voto: ausente ? null : b.voteLabel ?? "No votó",
          aprobada: t.approved,
        });
        if (!ausente) {
          e.votables++;
          if (b.voteLabel) e.emitidos++;
        }
      }
    }
  }

  return [...map.values()].sort((a, b) =>
    (ESTAMENTO_ORDER.indexOf(a.estamento) - ESTAMENTO_ORDER.indexOf(b.estamento)) || a.name.localeCompare(b.name, "es"));
}

const CARGO: Record<EstamentoKey, string> = {
  mesa: "Mesa Directiva FECh", cosefech: "COSEFECH", consejero: "Consejería FECh",
  cee: "Centro de Estudiantes", otro: "Interviniente externo",
};

export function nombreCompleto(name: string, e: EstamentoKey): string {
  if (e !== "cee") return name;
  const m = /^CE\s+(?:de\s+)?(.+)$/i.exec(name.trim());
  if (!m) return name;
  return /^Facultad/i.test(m[1]) ? `Centro de Estudiantes ${m[1]}` : `Centro de Estudiantes de ${m[1]}`;
}

export function cargoDe(e: EstamentoKey, collective: boolean, faculty: string | null | undefined): string {
  if (collective) return `Palabra colectiva de consejerías${faculty ? ` de ${faculty}` : ""}`;
  if (e === "cee") return faculty ? `Centro de Estudiantes · ${faculty}` : CARGO.cee;
  return `${CARGO[e]}${faculty ? ` de ${faculty}` : ""}`;
}

export type SpeakerRow = {
  name: string; group: string | null; faculty: string | null; estamento: EstamentoKey;
  seconds: number; turns: number; attended: number; collective: boolean;
};

// El ranking se normaliza por sesiones asistidas: quien vino a dos plenos y
// habló diez minutos no debe quedar bajo quien vino a ocho y habló quince.
export function buildSpeakers(sessions: AdminHistorySession[], attendance: MemberAttendance[]): SpeakerRow[] {
  const attendedBy = new Map(attendance.map((a) => [a.name, a.attended]));
  const map = new Map<string, SpeakerRow>();
  for (const s of sessions.filter((x) => x.phase === "pasado")) {
    for (const sp of s.speakers ?? []) {
      let e = map.get(sp.name);
      if (!e) {
        e = {
          name: sp.name, group: sp.group ?? null, faculty: sp.faculty ?? null, estamento: estamentoOf(sp.group),
          seconds: 0, turns: 0,
          attended: attendedBy.get(sp.name) ?? 0, collective: false,
        };
        map.set(sp.name, e);
      }
      e.seconds += sp.seconds;
      e.turns += sp.turns;
      e.collective ||= sp.collective ?? false;
    }
  }
  return [...map.values()];
}
