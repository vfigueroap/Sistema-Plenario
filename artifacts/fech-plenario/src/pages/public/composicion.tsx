
import { useState } from "react";
import type { PublicMember } from "@workspace/api-client-react";
import { ShapeMark, EstamentoShape } from "@/components/shape-mark";
import { ESTAMENTOS, ESTAMENTO_ORDER, estamentoOf } from "@/lib/groups";
import { campusDe, ordenCampus, SIN_CAMPUS } from "@/lib/campus";
import { nombreCompleto } from "./data";

const MESA_FECH = [
  { name: "Laura Mlynarz Greibe", cargo: "Presidencia" },
  { name: "Monserrat Lagos Moreno", cargo: "Vicepresidencia" },
  { name: "Javier Concha Rivas", cargo: "Secretaría General" },
  { name: "Sofia Coña Guzman", cargo: "Secretaría de Participación" },
  { name: "Jorge Jesus Medalla Malebran", cargo: "Secretaría de Bienestar" },
  { name: "Thiare Uribe Cerda", cargo: "Secretaría de Comunicaciones" },
  { name: "Camila Bustamante Tapia", cargo: "Secretaría de Finanzas" },
];

const CENTROS: Record<string, string> = {
  CEArq: "Arquitectura",
  CED: "Derecho",
  CEO: "Odontología",
  CEV: "Veterinaria",
  CEG: "Gobierno",
  CEFH: "Filosofía y Humanidades",
  CECSO: "Ciencias Sociales",
  CEFaQ: "Ciencias Químicas y Farmacéuticas",
};

const nombreCentro = (faculty: string | null | undefined) =>
  faculty ? (CENTROS[faculty] ? `CE de ${CENTROS[faculty]}` : faculty) : "Centro de Estudiantes";


function Hemiciclo({ groups }: { groups: Record<keyof typeof ESTAMENTOS, PublicMember[]> }) {
  const [hovered, setHovered] = useState<PublicMember | null>(null);
  const { mesa, cosefech, consejero, cee, otro } = groups;
  const perRing = Math.ceil(consejero.length / 3);
  const rings = [
    [...otro, ...cosefech],
    consejero.slice(0, perRing),
    consejero.slice(perRing, 2 * perRing),
    consejero.slice(2 * perRing),
    cee,
  ];
  const seats = mesa.map((person, i) => {
    const row = Math.floor(i / 6);
    const rowSize = Math.min(6, mesa.length - row * 6);
    return { person, x: 410 + (i % 6 - (rowSize - 1) / 2) * 22, y: 408 - row * 24 };
  });
  rings.forEach((ring, index) => {
    const radius = 95 + index * 72;
    ring.forEach((person, i) => {
      const fraction = ring.length === 1 ? 0.5 : i / (ring.length - 1);
      const angle = ((178 - 176 * fraction) * Math.PI) / 180;
      seats.push({ person, x: 410 + radius * Math.cos(angle), y: 430 - radius * Math.sin(angle) });
    });
  });

  return (
    <figure className="space-y-3">
      <svg viewBox="0 0 820 450" className="mx-auto block w-full max-w-3xl" role="img" aria-label="Hemiciclo por estamento">
        <path d="M 24 430 A 386 386 0 0 1 796 430" fill="none" className="stroke-border" />
        {seats.map(({ person, x, y }, i) => (
          <g key={i} onMouseEnter={() => setHovered(person)} onMouseLeave={() => setHovered(null)}>
            <title>{person.name}</title>
            <EstamentoShape estamento={estamentoOf(person.group)} x={x} y={y} r={hovered === person ? 12 : 9} />
          </g>
        ))}
      </svg>
      <figcaption className="text-sm text-muted-foreground">
        Pasa el cursor sobre un asiento para ver su nombre. También puedes consultar todos los nombres en la nómina por estamento debajo del hemiciclo.
      </figcaption>
      {hovered && <p className="text-sm font-semibold">{hovered.name}{hovered.faculty && " · " + hovered.faculty}</p>}
      <ul className="flex flex-wrap gap-3 border-y border-border py-3 text-sm">
        {ESTAMENTO_ORDER.filter((k) => groups[k].length > 0).map((k) => (
          <li key={k} className="flex items-center gap-2">
            <ShapeMark estamento={k} />{ESTAMENTOS[k].label} ({groups[k].length})
          </li>
        ))}
      </ul>
    </figure>
  );
}

const compareCampus = (a: string, b: string) => ordenCampus(a) - ordenCampus(b) || a.localeCompare(b, "es");
const campusLabel = (campus: string) => campus === SIN_CAMPUS ? campus : "Campus " + campus;

function Nomina({ people, byCampus, centers }: { people: PublicMember[]; byCampus: boolean; centers: boolean }) {
  if (!byCampus) return (
    <ul className="divide-y divide-border">
      {people.map((person, i) => (
        <li key={i} className="flex flex-wrap justify-between gap-2 py-3">
          <span>{person.name}</span><span className="text-sm text-muted-foreground">{person.faculty}</span>
        </li>
      ))}
    </ul>
  );

  const campuses = [...new Set(people.map(campusDe))].sort(compareCampus);
  return (
    <div className="space-y-3">
      {campuses.map((campus) => {
        const here = people.filter((person) => campusDe(person) === campus);
        const units = [...new Set(here.map((person) => person.faculty ?? "Sin unidad"))].sort((a, b) => a.localeCompare(b, "es"));
        return (
          <section key={campus} className="border-t border-border py-3">
            <h4 className="font-semibold">{campusLabel(campus)} ({here.length})</h4>
            <dl className="divide-y divide-border text-sm">
              {units.map((unit) => {
                const members = here.filter((person) => (person.faculty ?? "Sin unidad") === unit);
                return (
                  <div key={unit} className="py-3">
                    <dt className="font-medium">{centers ? nombreCentro(unit) : unit} ({members.length})</dt>
                    <dd><ul className="flex flex-wrap gap-x-4 gap-y-1">
                      {members.map((person, i) => <li key={i}>{centers ? nombreCompleto(person.name, "cee") : person.name}</li>)}
                    </ul></dd>
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })}
    </div>
  );
}

export function Composicion({ members }: { members: PublicMember[] }) {
  const groups: Record<keyof typeof ESTAMENTOS, PublicMember[]> = { mesa: [], cosefech: [], consejero: [], cee: [], otro: [] };
  for (const member of [...members].sort((a, b) => a.name.localeCompare(b.name, "es"))) {
    groups[estamentoOf(member.group)].push(member);
  }

  // Los cargos de la Mesa vienen de MESA_FECH; aquí, solo quienes no figuran en esa lista.
  const mesaExtra = groups.mesa.filter((m) => !MESA_FECH.some(({ name }) => name === m.name));
  const campuses = [...new Set([...groups.consejero, ...groups.cee].map(campusDe))].sort(compareCampus);
  return (
    <div className="space-y-8">
      <p>Integran el Pleno la Mesa Directiva de la FECh, el COSEFECH, las Consejerías FECh y los Centros de Estudiantes.</p>
      {members.length ? <Hemiciclo groups={groups} /> : <p>La nómina de integrantes del Pleno aún no está publicada. Consulta abajo los cargos de la Mesa Directiva.</p>}
      <section>
        <h2 className="mb-3 text-xl font-bold">Nómina por estamento</h2>
        {campuses.length > 0 && <details className="border-t border-border">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Resumen por campus ({campuses.length})</summary>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Resumen por campus">
            <table className="w-full min-w-[360px] text-sm">
              <thead><tr className="border-b border-border text-right">
                <th className="py-3 text-left">Campus</th><th>Consejerías</th><th>Centros</th><th>Total</th>
              </tr></thead>
              <tbody className="divide-y divide-border tabular-nums">
                {campuses.map((campus) => {
                  const councils = groups.consejero.filter((member) => campusDe(member) === campus).length;
                  const centers = groups.cee.filter((member) => campusDe(member) === campus).length;
                  return <tr key={campus} className="text-right">
                    <th className="py-3 text-left font-medium">{campusLabel(campus)}</th><td>{councils}</td><td>{centers}</td><td>{councils + centers}</td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
          {campuses.includes(SIN_CAMPUS) && <p className="py-3 text-sm text-muted-foreground">Algunas personas no tienen campus registrado.</p>}
        </details>}
        {ESTAMENTO_ORDER.filter((k) => k === "mesa" || groups[k].length).map((k) => (
          <details key={k} className="border-t border-border">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">
              <span className="inline-flex items-center gap-2"><ShapeMark estamento={k} />{ESTAMENTOS[k].label} ({k === "mesa" ? MESA_FECH.length + mesaExtra.length : groups[k].length})</span>
            </summary>
            {k === "mesa" && (
              <dl className="divide-y divide-border">
                {MESA_FECH.map(({ name, cargo }) => (
                  <div key={cargo} className="flex flex-wrap justify-between gap-2 py-3">
                    <dt className="text-sm text-muted-foreground">{cargo}</dt><dd>{name}</dd>
                  </div>
                ))}
              </dl>
            )}
            <Nomina people={k === "mesa" ? mesaExtra : groups[k]} byCampus={k === "consejero" || k === "cee"} centers={k === "cee"} />
          </details>
        ))}
      </section>
    </div>
  );
}
