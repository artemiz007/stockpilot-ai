import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stop the local dev server the safe way.
 *
 * The embedded database writes its files while the server runs, so a hard kill
 * can corrupt .data/pg. This route answers, closes the database and then exits.
 * It does not exist in production.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const host = (request.headers.get("host") || "").split(":")[0];
  const loopback = host === "127.0.0.1" || host === "localhost" || host === "[::1]";
  // The extra header makes a cross-site page fail its CORS preflight, so only
  // scripts/dev-stop.mjs can stop the server.
  if (!loopback || request.headers.get("x-dev-stop") !== "1") {
    return NextResponse.json({ error: "Only the local dev-stop script can stop the dev server" }, { status: 403 });
  }

  setTimeout(async () => {
    try {
      const { closeDatabase } = await import("@/lib/db-shutdown");
      await closeDatabase();
      console.log("[dev] embedded database closed, stopping the server");
    } catch (error) {
      console.error("[dev] could not close the embedded database", error);
    }
    process.exit(0);
  }, 100);

  return NextResponse.json({ ok: true, stopping: true });
}
