import { sql } from "./db";

export async function recordActivity(input: {
  workspaceId: string;
  actorUserId: string | null;
  eventType: string;
  summary: string;
  entityType?: string;
  entityId?: string;
}): Promise<void> {
  await sql(
    `insert into activity_events
      (id, workspace_id, actor_user_id, event_type, summary, entity_type, entity_id)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [
      crypto.randomUUID(),
      input.workspaceId,
      input.actorUserId,
      input.eventType,
      input.summary,
      input.entityType ?? null,
      input.entityId ?? null,
    ],
  );
}
