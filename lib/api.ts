import { NextResponse } from 'next/server';
import type { ZodType } from 'zod';

import { AuthError } from '@/lib/auth';
import { SupabaseNotConfiguredError } from '@/lib/supabase';
import { VibedError } from '@/lib/vibed';

/** Shared helpers for API route handlers: error envelopes + body parsing. */

export function apiError(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: { code, message, ...extra } }, { status });
}

/** Map a thrown error to the right HTTP response without leaking internals. */
export function errorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return apiError(err.status, 'UNAUTHORIZED', err.message);
  }
  if (err instanceof VibedError) {
    // Preserve Vibed's status code and structured error cleanly.
    return apiError(err.status, err.code, err.message);
  }
  if (err instanceof SupabaseNotConfiguredError) {
    return apiError(503, 'SUPABASE_NOT_CONFIGURED', err.message);
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error.';
  return apiError(500, 'INTERNAL_ERROR', message);
}

export async function parseBody<T>(
  req: Request,
  schema: ZodType<T>,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return { ok: false, response: apiError(400, 'INVALID_JSON', 'Request body must be valid JSON.') };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.join('.') || '*',
      message: issue.message,
    }));
    return {
      ok: false,
      response: apiError(400, 'INVALID_REQUEST', 'Request body failed validation.', { issues }),
    };
  }
  return { ok: true, data: parsed.data };
}

export function cardNotFound(cardId: string): NextResponse {
  return apiError(404, 'CARD_NOT_FOUND', `No virtual card with id "${cardId}" for this user.`);
}
