import { headers } from 'next/headers';

import { liveKeyConfigured } from '@/lib/vibed';

/**
 * GET /api/config/mode: `{ liveAvailable: boolean }`
 *
 * Tells the frontend whether a live API key (VIBED_LIVE_API_KEY) is
 * configured on the server, so the mode toggle can enable/disable Live Mode
 * without exposing any key material. This is public config metadata (like
 * /api/health): it carries no user data, so it sits outside authenticate().
 * headers() opts the handler into request-time execution (cacheComponents:
 * without it the answer would be baked at build time, before env vars exist).
 */
export async function GET() {
  await headers();
  return Response.json(
    { liveAvailable: liveKeyConfigured() },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
