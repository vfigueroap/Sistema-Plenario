import { and, eq, sql } from "drizzle-orm";
import { db, plenariasTable, sessionWeightsTable, usersTable } from "@workspace/db";
import { COUNCIL_GROUP, distributeCouncilWeights } from "./councilWeights";

// Per-session frozen voting weights. Every session gets a snapshot of all
// members' weights at creation time; later weight edits never retro-affect an
// existing session's totals, quorums, or denominators. Members created after
// the session who still join it (open older session) get a snapshot row on
// first attendance. Anyone missing from the snapshot falls back to their
// current weight.

export interface SessionWeightEntry {
  weight: string;
  weightAlt: string;
}

export type SessionWeightMap = Map<number, SessionWeightEntry>;

export async function getSessionWeightMap(sessionId: number): Promise<SessionWeightMap> {
  const rows = await db
    .select()
    .from(sessionWeightsTable)
    .where(eq(sessionWeightsTable.sessionId, sessionId));
  return new Map(rows.map((r) => [r.userId, { weight: r.weight, weightAlt: r.weightAlt }]));
}

// All snapshot rows grouped by session — for endpoints that load every session.
export async function getAllSessionWeightMaps(): Promise<Map<number, SessionWeightMap>> {
  const rows = await db.select().from(sessionWeightsTable);
  const bySession = new Map<number, SessionWeightMap>();
  for (const r of rows) {
    let m = bySession.get(r.sessionId);
    if (!m) bySession.set(r.sessionId, (m = new Map()));
    m.set(r.userId, { weight: r.weight, weightAlt: r.weightAlt });
  }
  return bySession;
}

// Overlay snapshot weights onto member rows (falls back to current weights
// for anyone missing from the snapshot).
export function applySessionWeights<
  M extends { id: number; votingWeight: string; votingWeightAlt: string },
>(members: M[], weights: SessionWeightMap | undefined): M[] {
  if (!weights || weights.size === 0) return members;
  return members.map((m) => {
    const w = weights.get(m.id);
    return w ? { ...m, votingWeight: w.weight, votingWeightAlt: w.weightAlt } : m;
  });
}

// Effective frozen weight for one member (used when freezing weight_at_vote).
export function isInSessionRoster(
  member: { id: number; active: boolean; group: string | null },
  weights: SessionWeightMap | undefined,
  historical: boolean,
): boolean {
  const weight = weights?.get(member.id);
  if (historical && member.group === COUNCIL_GROUP && weight) return Number(weight.weight) > 0;
  return member.active;
}

export function sessionWeightFor(
  weights: SessionWeightMap,
  userId: number,
  useAlt: boolean,
  fallback: { votingWeight: string; votingWeightAlt: string },
): string {
  const w = weights.get(userId);
  if (w) return useAlt ? w.weightAlt : w.weight;
  return useAlt ? fallback.votingWeightAlt : fallback.votingWeight;
}

// Snapshot every existing user's weights for a freshly created session.
export async function snapshotSessionWeights(sessionId: number): Promise<void> {
  await db.execute(sql`
    INSERT INTO session_weights (session_id, user_id, weight, weight_alt)
    SELECT ${sessionId}, id, voting_weight, voting_weight_alt FROM users
    ON CONFLICT (session_id, user_id) DO NOTHING
  `);
  await redistributeSessionCouncilWeights(sessionId);
}

// Callers hold the session row lock when editing an existing session.
export async function redistributeSessionCouncilWeights(sessionId: number): Promise<void> {
  const councillors = await db.select({
    id: usersTable.id, active: usersTable.active, weightAlt: usersTable.votingWeightAlt,
  }).from(usersTable).where(and(
    eq(usersTable.rol, "miembro"),
    eq(usersTable.group, COUNCIL_GROUP),
    sql`(
      ${usersTable.createdAt} <= (SELECT created_at FROM plenarias WHERE id = ${sessionId})
      OR EXISTS (
        SELECT 1 FROM attendance WHERE session_id = ${sessionId} AND user_id = ${usersTable.id}
      )
    )`,
  ));
  if (councillors.length === 0) return;
  const weights = distributeCouncilWeights(councillors);
  await db.insert(sessionWeightsTable).values(councillors.map((member) => ({
    sessionId,
    userId: member.id,
    weight: weights.get(member.id)!,
    weightAlt: member.weightAlt,
  }))).onConflictDoUpdate({
    target: [sessionWeightsTable.sessionId, sessionWeightsTable.userId],
    set: { weight: sql`excluded.weight` },
    setWhere: sql`${sessionWeightsTable.weight} IS DISTINCT FROM excluded.weight`,
  });
}

// Keeps users.voting_weight equal to the automatic split: 45 points shared equally
// among the active councillors, and 0 for the inactive ones.
export async function syncCouncilUserWeights(): Promise<void> {
  const councillors = await db.select({ id: usersTable.id, active: usersTable.active }).from(usersTable)
    .where(and(eq(usersTable.rol, "miembro"), eq(usersTable.group, COUNCIL_GROUP)));
  if (councillors.length === 0) return;
  const weights = distributeCouncilWeights(councillors);
  const values = sql.join(
    [...weights].map(([id, weight]) => sql`(${id}::int, ${weight}::numeric)`),
    sql`, `,
  );
  await db.execute(sql`
    UPDATE users u SET voting_weight = v.w
    FROM (VALUES ${values}) AS v(id, w)
    WHERE u.id = v.id AND u.voting_weight IS DISTINCT FROM v.w
  `);
}

export async function lockCouncilWeights(): Promise<void> {
  await db.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(
    'plenario:council-weights:' || coalesce(current_setting('app.institution_id', true), ''), 0
  ))`);
}

export async function lockOpenSessionsForWeights(): Promise<number[]> {
  const sessions = await db.select({ id: plenariasTable.id }).from(plenariasTable)
    .where(eq(plenariasTable.status, "abierta")).orderBy(plenariasTable.id).for("update");
  return sessions.map((session) => session.id);
}

// Late-created member joining an older open session: freeze their weights at
// first attendance (no-op if a snapshot row already exists).
export async function ensureSessionWeightForUser(sessionId: number, userId: number): Promise<void> {
  await db.execute(sql`
    INSERT INTO session_weights (session_id, user_id, weight, weight_alt)
    SELECT ${sessionId}, id, voting_weight, voting_weight_alt FROM users WHERE id = ${userId}
    ON CONFLICT (session_id, user_id) DO NOTHING
  `);
}
