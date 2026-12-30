import { PrivyClient } from '@privy-io/server-auth';
import 'server-only';

/**
 * Server-side Privy authentication.
 *
 * Every user route (except /api/webhooks/vibed and /api/health) must call
 * `authenticate(req)` and pass the returned privyUserId around. The Privy user
 * id (did:privy:…) doubles as the Vibed `client_ref`.
 *
 * Privy's access token comes from the browser as `Authorization: Bearer <token>`
 * (getAccessToken() from @privy-io/react-auth). The app secret and every token
 * verification stay on the server.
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

function getPrivyClient(): PrivyClient {
  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
  const appSecret = process.env.PRIVY_APP_SECRET;
  if (!appId || !appSecret || appId.startsWith('your_')) {
    throw new AuthError('Privy is not configured on the server (set NEXT_PUBLIC_PRIVY_APP_ID and PRIVY_APP_SECRET).', 503);
  }
  if (!privyClient) {
    privyClient = new PrivyClient(appId, appSecret);
  }
  return privyClient;
}

/**
 * Verify the `Authorization: Bearer <privy_token>` header and return the
 * authenticated user. Throws AuthError on any failure (missing header, invalid
 * or expired token, missing configuration).
 *
 * Local-only testing bypass: when BOTH LEASH_DEV_AUTH_USER_ID and
 * LEASH_DEV_AUTH_TOKEN are set, a request whose bearer token equals
 * LEASH_DEV_AUTH_TOKEN authenticates as that user. This exists so the backend
 * can be exercised with curl before the frontend exists. Never set either
 * variable in a deployed environment.
 */
export async function authenticate(req: Request): Promise<AuthenticatedUser> {
  const header = req.headers.get('authorization');
  if (!header || !/^Bearer\s+\S+/i.test(header)) {
    throw new AuthError('Missing Authorization header. Send `Authorization: Bearer <privy_access_token>`.');
  }
  const token = header.replace(/^Bearer\s+/i, '').trim();

  // Opt-in dev bypass (see docstring). Both variables must be set together.
  const devUserId = process.env.LEASH_DEV_AUTH_USER_ID;
  const devToken = process.env.LEASH_DEV_AUTH_TOKEN;
  if (devUserId && devToken) {
    if (token === devToken) {
      return { privyUserId: devUserId, email: null, walletAddress: null };
    }
  }

  try {
    const client = getPrivyClient();
    // getUser({ idToken }) verifies the access token with Privy and returns
    // the user (id = DID, linked email and most recently linked wallet).
    const user = await client.getUser({ idToken: token });
    if (!user?.id) {
      throw new AuthError('Privy did not return a user for this access token.');
    }
    return {
      privyUserId: user.id,
      email: user.email?.address ?? null,
      walletAddress: user.wallet?.address ?? null,
    };
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError('Invalid or expired Privy access token.');
  }
}
