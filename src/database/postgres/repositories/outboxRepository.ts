import { pgQuery } from '../connection.ts';
import crypto from 'crypto';

export interface OutboxEventRow {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  payload: any;
  status: 'pending' | 'published' | 'failed';
  attempts: number;
  error_message: string | null;
  created_at: string;
  published_at: string | null;
}

export async function createOutboxEvent(
  aggregateType: string,
  aggregateId: string,
  eventType: string,
  payload: any
): Promise<OutboxEventRow> {
  const id = `out_${crypto.randomUUID()}`;
  const res = await pgQuery<OutboxEventRow>(
    `INSERT INTO outbox_events (id, aggregate_type, aggregate_id, event_type, payload)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *;`,
    [id, aggregateType, aggregateId, eventType, JSON.stringify(payload)]
  );
  return res.rows[0];
}

export async function getPendingOutboxEvents(limit = 50): Promise<OutboxEventRow[]> {
  const res = await pgQuery<OutboxEventRow>(
    `SELECT * FROM outbox_events
     WHERE status = 'pending' AND attempts < 5
     ORDER BY created_at ASC
     LIMIT $1;`,
    [limit]
  );
  return res.rows;
}

export async function markOutboxEventPublished(id: string): Promise<void> {
  await pgQuery(
    `UPDATE outbox_events
     SET status = 'published', published_at = CURRENT_TIMESTAMP
     WHERE id = $1;`,
    [id]
  );
}

export async function markOutboxEventFailed(id: string, errorMessage: string): Promise<void> {
  await pgQuery(
    `UPDATE outbox_events
     SET status = CASE WHEN attempts + 1 >= 5 THEN 'failed' ELSE 'pending' END,
         attempts = attempts + 1,
         error_message = $1
     WHERE id = $2;`,
    [errorMessage, id]
  );
}
