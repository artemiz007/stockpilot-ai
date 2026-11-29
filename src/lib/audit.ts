import "server-only";
import { sql, execute } from "@/lib/db";

export type AuditInput = {
  businessId?: string | null;
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entity?: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
};

export async function audit(input: AuditInput): Promise<void> {
  try {
    await execute(
      `insert into audit_logs (business_id, actor_id, actor_email, action, entity, entity_id, metadata, ip)
       values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        input.businessId ?? null,
        input.actorId ?? null,
        input.actorEmail ?? null,
        input.action,
        input.entity ?? null,
        input.entityId ?? null,
        JSON.stringify(input.metadata ?? {}),
        input.ip ?? null,
      ],
    );
  } catch (error) {
    console.error("audit log failed", error);
  }
}

/** Fixed-window rate limiter backed by Postgres so it works across serverless instances. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<{ ok: boolean; remaining: number }> {
  const row = await sql<{ count: number; window_start: string }>(
    `insert into rate_limits (key, count, window_start) values ($1, 1, now())
     on conflict (key) do update set
       count = case when rate_limits.window_start < now() - ($3 || ' seconds')::interval then 1 else rate_limits.count + 1 end,
       window_start = case when rate_limits.window_start < now() - ($3 || ' seconds')::interval then now() else rate_limits.window_start end
     returning count, window_start`,
    [key, 1, String(windowSeconds)],
  ).catch(() => [] as any[]);
  const count = Number(row[0]?.count ?? 1);
  return { ok: count <= limit, remaining: Math.max(0, limit - count) };
}

export async function getSetting<T = any>(key: string): Promise<T | null> {
  const rows = await sql<{ value: T }>(`select value from app_settings where key = $1`, [key]);
  return rows[0]?.value ?? null;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await execute(
    `insert into app_settings (key, value, updated_at) values ($1,$2,now())
     on conflict (key) do update set value = $2, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}
