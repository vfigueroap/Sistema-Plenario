// Solo para la rama demo-rediseno: responde /api con datos ficticios dentro de la página. No fusionar a main.
import seed from "./demo-data.json";

type Json = any;
type Rol = "admin" | "miembro";
type Db = { public: Record<string, Json>; admin: Record<string, Json>; miembro: Record<string, Json> };
const ROLES: Rol[] = ["admin", "miembro"];

const saved = sessionStorage.getItem("demo-db");
const db: Db = saved ? JSON.parse(saved) : structuredClone(seed);
const rolActual = () => sessionStorage.getItem("demo-rol") as Rol | null;
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function vote(topicId: string, body: Json): Response {
  const mine = db.miembro[`/api/topics/${topicId}/results`];
  if (!mine || mine.status !== "abierto") return reply({ error: "La votación no está abierta" }, 400);
  if (mine.myVote || mine.myAllocations.length) return reply({ error: "Ya emitiste tu voto en este tema" }, 409);
  const me = db.miembro["/api/auth/me"];
  const w = me.votingWeight;
  const picks: Json[] = body.allocations ?? [];
  for (const rol of ROLES) {
    const r = db[rol][`/api/topics/${topicId}/results`];
    r.voteCount += 1;
    if (r.type === "candidato") {
      for (const c of r.candidates) if (picks.some((p) => p.candidateId === c.candidateId)) { c.weight += w; c.count += 1; }
      const abstained = r.votesPerVoter - picks.filter((p) => p.candidateId !== null).length;
      r.abstenciónWeight += w * abstained;
      r.abstenciónCount += abstained;
      const total = r.candidates.reduce((sum: number, c: Json) => sum + c.weight, r.abstenciónWeight);
      for (const c of r.candidates) c.percentage = total ? (c.weight / total) * 100 : 0;
      r.sinVotoWeight -= w;
      r.votedCount += 1;
    } else {
      for (const part of [r.weights, r.percentages]) { part[body.option] += w; part.sinVoto -= w; }
    }
    const row = db[rol][`/api/topics/${topicId}/ballots`].members.find((m: Json) => m.userId === me.id);
    row.voted = true;
    row.voteLabel = body.option ?? (picks.map((p) => mine.candidates.find((c: Json) => c.candidateId === p.candidateId)?.name ?? "Abstención").join(", ") || "Abstención");
  }
  if (body.option) mine.myVote = body.option;
  else mine.myAllocations = picks.length ? picks : [{ candidateId: null, count: 1 }];
  return reply({ topicId: Number(topicId), option: body.option ?? null, weightAtVote: w });
}

function setTopicStatus(topicId: number, status: string) {
  for (const rol of ROLES) {
    const r = db[rol][`/api/topics/${topicId}/results`];
    r.status = status;
    r.approved = status === "cerrado" && r.type === "mocion" ? r.weights.favor * 2 > r.weights.total : null;
    for (const t of db[rol][`/api/sessions/${r.sessionId}/topics`]) if (t.id === topicId) t.status = status;
  }
}

function handle(method: string, path: string, body: Json): Response {
  if (path === "/api/auth/login") {
    sessionStorage.setItem("demo-rol", /admin|mesa/i.test(body.username) ? "admin" : "miembro");
    return reply(db[rolActual()!]["/api/auth/me"]);
  }
  if (path === "/api/auth/logout") { sessionStorage.removeItem("demo-rol"); return reply({ ok: true }); }
  if (path in db.public) return reply(db.public[path]);
  const rol = rolActual();
  if (!rol) return reply({ error: "No autenticado" }, 401);
  if (method === "GET") return path in db[rol] ? reply(db[rol][path]) : reply([]);

  const voted = /^\/api\/topics\/(\d+)\/vote$/.exec(path);
  if (voted) return vote(voted[1], body);
  const topic = /^\/api\/topics\/(\d+)$/.exec(path);
  if (method === "PATCH" && topic && Object.keys(body).join() === "status") {
    setTopicStatus(Number(topic[1]), body.status);
    return reply(db[rol][`/api/topics/${topic[1]}/results`]);
  }
  const session = /^\/api\/sessions\/(\d+)$/.exec(path);
  if (method === "PATCH" && session && body.status) {
    const id = Number(session[1]);
    if (body.status === "cerrada") for (const t of db.admin[`${path}/topics`]) if (t.status === "abierto") setTopicStatus(t.id, "cerrado");
    for (const r of ROLES) for (const s of [db[r][path], ...db[r]["/api/sessions"].filter((x: Json) => x.id === id)]) s.status = body.status;
    return reply(db[rol][path]);
  }
  return reply({ error: "Esta acción no está disponible en la demostración." }, 403);
}

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const request = new Request(input, init);
  const { pathname, origin } = new URL(request.url);
  if (origin !== location.origin || !pathname.startsWith("/api/")) return realFetch(input, init);
  const text = await request.text();
  const response = handle(request.method, pathname, text ? JSON.parse(text) : {});
  if (request.method !== "GET") sessionStorage.setItem("demo-db", JSON.stringify(db));
  return response;
};

function go(rol: Rol | null, path: string) {
  if (rol) sessionStorage.setItem("demo-rol", rol);
  location.assign(path);
}

export function DemoBar() {
  const link = "min-h-11 underline underline-offset-4";
  return (
    <aside aria-label="Demostración" className="bg-foreground text-background">
      <div className="container mx-auto flex flex-wrap items-center gap-x-5 px-4 text-sm">
        <p className="py-2">Demostración con datos ficticios. Puedes votar y cerrar mociones; el resto de los cambios está desactivado.</p>
        <button type="button" className={link} onClick={() => go(null, "/")}>Portal público</button>
        <button type="button" className={link} onClick={() => go("miembro", "/member")}>Ver como integrante</button>
        <button type="button" className={link} onClick={() => go("admin", "/admin/sessions/3")}>Ver como mesa</button>
        <button type="button" className={link} onClick={() => { sessionStorage.clear(); location.assign("/"); }}>Reiniciar</button>
      </div>
    </aside>
  );
}
