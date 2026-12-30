import { connection } from 'next/server';

/** GET /api/health — liveness probe (no auth). */
export async function GET() {
  // Marks the handler as dynamic so the health check always runs live.
  await connection();
  return Response.json({ ok: true, service: 'leash-api' });
}
