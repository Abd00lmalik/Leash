import { PrivyClient } from '@privy-io/server-auth';
import 'server-only';

/**
 * Server-side Privy authentication.
 *
 * Every user route (except /api/webhooks/vibed and /api/health) must call
 * `authenticate(req)` and pass the returned privyUserId around. The Privy user
 * id (did:privy:…) doubles as the Vibed `client_ref`.
 *
 * The credential is the Privy **app access token** from the browser's
 * `getAccessToken()` (@privy-io/react-auth), sent as
 * `Authorization: Bearer <token>`. If that header is absent, the `privy-token`
 * cookie is used as a fallback. The token is verified with
 * `PrivyClient.verifyAuthToken()` — the SDK's ES256 check against Privy's own
 * verification key — which returns the signed claims (userId = the Privy DID).
 * The user profile (email / wallet) is fetched separately, best-effort, and
 * cached; a profile fetch failure never fails authentication.
 *
 * The app secret and every token verification stay on the server. Failed
 * verifications are logged with a precise reason (expired / wrong app /
 * malformed) — never with the raw token.
 */

export interface AuthenticatedUser {
  /** Privy DID, e.g. did:privy:… — used as the Vibed client_ref. */
  privyUserId: string;
  email: string | null;
  walletAddress: string | null;
}

export class AuthError extends Error {
  readonly status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}

let privyClient: PrivyClient | null = null;

function privyAppId(): string {
  // .trim() guards against values pasted into hosting dashboards with stray
  // whitespace or trailing newlines (Vercel stores them verbatim).
  return (process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? '').trim();
}

function getPrivyClient(): PrivyClient {
  const appId = privyAppId();
  const appSecret = (process.env.PRIVY_APP_SECRET ?? '').trim();
  if (!appId || !appSecret || appId.startsWith('your_')) {
    throw new AuthError('Privy is not configured on the server (set NEXT_PUBLIC_PRIVY_APP_ID and PRIVY_APP_SECRET).', 503);
  }
  if (!privyClient) {
    privyClient = new PrivyClient(appId, appSecret);
  }
  return privyClient;
}

/**
 * Reads the bearer token: `Authorization: Bearer <token>` first, then the
 * `privy-token` cookie (Privy sets it on the browser for the app domain).
 */
function readBearerToken(req: Request): string | null {
  const header = req.headers.get('authorization');
  if (header && /^Bearer\s+\S+/i.test(header)) {
    return header.replace(/^Bearer\s+/i, '').trim();
  }
  const cookie = req.headers.get('cookie');
  if (cookie) {
    const match = /(?:^|;\s*)privy-token=([^;]+)/i.exec(cookie);
    if (match) {
      try {
        return decodeURIComponent(match[1]).trim();
      } catch {
        return match[1].trim();
      }
    }
  }
  return null;
}

/**
 * Decodes — but never verifies and never logs — the JWT payload locally so a
 * failed verification can be logged with a precise reason: expired, issued for
 * a different app, or malformed. Only the non-sensitive `exp` / `aud` / `sub`
 * presence claims are inspected; the token and signature stay out of logs.
 */
function describeTokenProblem(token: string, appId: string): string {
  const segments = token.split('.');
  if (segments.length !== 3 || !segments[0] || !segments[1]) {
    return 'malformed JWT (expected three dot-separated segments)';
  }
  try {
    const b64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(Buffer.from(b64, 'base64').toString('utf8')) as {
      exp?: number;
      aud?: string | string[];
      sub?: string;
    };
    if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now()) {
      return `expired (exp ${new Date(payload.exp * 1000).toISOString()})`;
    }
    const audience = Array.isArray(payload.aud) ? payload.aud[0] : payload.aud;
    if (audience && appId && audience !== appId) {
      return `issued for a different app (aud ${audience.slice(0, 8)}…, expected this appId)`;
    }
    if (!payload.sub) return 'missing subject (sub) claim';
    return 'signature verification failed against Privy';
  } catch {
    return 'malformed JWT payload (not base64-encoded JSON)';
  }
}

interface CachedProfile {
  expiresAt: number;
  email: string | null;
  walletAddress: string | null;
}

/** Best-effort profile cache so authn stays local + signature-only per request. */
const profileCache = new Map<string, CachedProfile>();
const PROFILE_TTL_MS = 10 * 60_000;

async function fetchProfile(client: PrivyClient, privyUserId: string): Promise<CachedProfile> {
  const cached = profileCache.get(privyUserId);
  if (cached && cached.expiresAt > Date.now()) return cached;
  try {
    const user = await client.getUserById(privyUserId);
    const entry: CachedProfile = {
      expiresAt: Date.now() + PROFILE_TTL_MS,
      email: user?.email?.address ?? null,
      walletAddress: user?.wallet?.address ?? null,
    };
    profileCache.set(privyUserId, entry);
    return entry;
  } catch {
    // getUserById is rate-limited; enrichment is optional — the token itself
    // already verified. Retry profile again after the TTL.
    const entry: CachedProfile = { expiresAt: Date.now() + PROFILE_TTL_MS, email: null, walletAddress: null };
    profileCache.set(privyUserId, entry);
    return entry;
  }
}

/**
 * Verify the bearer credential and return the authenticated user. Throws
 * AuthError on any failure (missing header, invalid or expired token, missing
 * configuration). Errors are logged server-side with a reason, never the token.
 *
 * Local-only testing bypass: when BOTH LEASH_DEV_AUTH_USER_ID and
 * LEASH_DEV_AUTH_TOKEN are set, a request whose bearer token equals
 * LEASH_DEV_AUTH_TOKEN authenticates as that user. This exists so the backend
 * can be exercised with curl before the frontend exists. Never set either
 * variable in a deployed environment.
 */
export async function authenticate(req: Request): Promise<AuthenticatedUser> {
  const token = readBearerToken(req);
  if (!token) {
    throw new AuthError('Missing Authorization header. Send `Authorization: Bearer <privy_access_token>`.');
  }

  // Opt-in dev bypass (see docstring). Both variables must be set together.
  const devUserId = process.env.LEASH_DEV_AUTH_USER_ID;
  const devToken = process.env.LEASH_DEV_AUTH_TOKEN;
  if (devUserId && devToken) {
    if (token === devToken) {
      return { privyUserId: devUserId, email: null, walletAddress: null };
    }
  }

  const appId = privyAppId();
  let client: PrivyClient;
  try {
    client = getPrivyClient();
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError('Privy is not configured on the server.');
  }

  try {
    // verifyAuthToken is the correct check for the ACCESS token the browser
    // sends (getUser({ idToken }) expects Privy's separate *identity* token
    // and rejects access tokens). Returns signed claims incl. userId.
    const claims = await client.verifyAuthToken(token);
    if (!claims?.userId) {
      throw new AuthError('Privy did not return a user for this access token.');
    }
    const profile = await fetchProfile(client, claims.userId);
    return {
      privyUserId: claims.userId,
      email: profile.email,
      walletAddress: profile.walletAddress,
    };
  } catch (err) {
    if (err instanceof AuthError) throw err;
    // Log the precise reason server-side; never the raw token.
    const reason = describeTokenProblem(token, appId);
    console.error(`[auth] Privy access token rejected (${reason})`);
    throw new AuthError('Invalid or expired Privy access token.');
  }
}
