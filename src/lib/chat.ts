import "server-only";
import { sql } from "@/lib/db";
import { rateLimit } from "@/lib/audit";

/** One chat room per business: every owner and staff member sees the same room. */

export type ChatMessage = {
  id: string;
  author_id: string | null;
  author_name: string;
  body: string;
  created_at: string;
};

export const MAX_MESSAGE_LENGTH = 2000;

export async function listTeamMessages(
  businessId: string,
  options: { after?: string | null; limit?: number } = {},
): Promise<ChatMessage[]> {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 200);
  if (options.after) {
    return sql<ChatMessage>(
      `select id, author_id, author_name, body, created_at from team_messages
       where business_id=$1 and created_at > $2
       order by created_at asc limit $3`,
      [businessId, options.after, limit],
    );
  }
  const rows = await sql<ChatMessage>(
    `select id, author_id, author_name, body, created_at from team_messages
     where business_id=$1 order by created_at desc limit $2`,
    [businessId, limit],
  );
  return rows.reverse();
}

export async function postTeamMessage(input: {
  businessId: string;
  userId: string;
  authorName: string;
  body: string;
}): Promise<{ ok: true; message: ChatMessage } | { ok: false; error: string }> {
  const body = input.body.trim();
  if (!body) return { ok: false, error: "Write a message first." };
  if (body.length > MAX_MESSAGE_LENGTH) {
    return { ok: false, error: `Keep the message under ${MAX_MESSAGE_LENGTH} characters.` };
  }

  const limit = await rateLimit(`chat:${input.userId}`, 20, 60);
  if (!limit.ok) return { ok: false, error: "You are sending messages too fast. Wait a minute." };

  const rows = await sql<ChatMessage>(
    `insert into team_messages (business_id, author_id, author_name, body)
     values ($1,$2,$3,$4)
     returning id, author_id, author_name, body, created_at`,
    [input.businessId, input.userId, input.authorName || "Teammate", body],
  );
  const message = rows[0];
  if (!message) return { ok: false, error: "The message could not be saved. Try again." };
  return { ok: true, message };
}
