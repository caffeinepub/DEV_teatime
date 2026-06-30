/**
 * Google OAuth 2.0 PKCE flow for obtaining a Gmail-scope access token.
 *
 * Uses the authorization-code + PKCE flow (not implicit) so the access token
 * is never returned in the URL fragment and we can refresh silently. The token
 * is stored per-browser in sessionStorage keyed by the II principal so that
 * different users on the same browser don't collide.
 *
 * Scope: https://www.googleapis.com/auth/gmail.send
 * Client ID: configured Google Cloud OAuth client (TeaTime!).
 */

const GOOGLE_CLIENT_ID =
  "776815084452-8t1kcrjouc2pp7c6s2r86k41c6cs5mqd.apps.googleusercontent.com";

const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";

/**
 * Clean redirect URI: bare origin only — no pathname, no trailing slash, no
 * query string, no hash. Google's OAuth console requires an exact match
 * against the registered authorized redirect URI (e.g.
 * https://successive-emerald-lgl-draft.dev.caffeine.xyz), so including the
 * pathname or any stray `?code=...` / `#fragment` would cause
 * redirect_uri_mismatch.
 */
const REDIRECT_URI = `${window.location.origin}`;

/** Buffer (ms) subtracted from token expiry to treat tokens as expired early. */
const EXPIRY_BUFFER_MS = 60_000;

/**
 * Structured outcome of an OAuth redirect handling attempt. Callers use this to
 * surface a friendly, actionable error message in the UI (not just console).
 */
export interface OAuthRedirectResult {
  /** The principal whose token was refreshed, if the flow succeeded. */
  principal: string | null;
  /** Human-friendly error code when the flow failed; null on success. */
  error: OAuthError | null;
}

export type OAuthError =
  | "state_mismatch"
  | "missing_verifier"
  | "token_exchange_failed"
  | "no_access_token"
  | "network_error";

/** Short, friendly explanation shown to the user when OAuth fails. */
export const OAUTH_ERROR_MESSAGES: Record<OAuthError, string> = {
  state_mismatch:
    "The connection couldn't be verified (security state mismatch). Please try connecting Gmail again.",
  missing_verifier:
    "We couldn't find the connection details — your session may have been cleared. Please try connecting Gmail again.",
  token_exchange_failed:
    "Google rejected the connection. If you're using a preview URL, it may need to be registered as an authorized redirect URI in the Google Cloud Console.",
  no_access_token:
    "Google didn't return an access token. Please try connecting Gmail again.",
  network_error:
    "We couldn't reach Google to finish the connection. Check your connection and try again.",
};

interface StoredToken {
  accessToken: string;
  /** Absolute epoch-ms expiry. */
  expiresAt: number;
}

function storageKey(principal: string): string {
  return `teatime.gmail.token.${principal}`;
}

function base64UrlEncode(bytes: Uint8Array): string {
  const bin = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

async function sha256(input: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  return new Uint8Array(digest);
}

function readStoredToken(principal: string): StoredToken | null {
  try {
    const raw = sessionStorage.getItem(storageKey(principal));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredToken;
    if (
      typeof parsed.accessToken !== "string" ||
      typeof parsed.expiresAt !== "number"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredToken(principal: string, token: StoredToken): void {
  try {
    sessionStorage.setItem(storageKey(principal), JSON.stringify(token));
  } catch {
    /* sessionStorage may be unavailable (private mode) — ignore. */
  }
}

function clearStoredToken(principal: string): void {
  try {
    sessionStorage.removeItem(storageKey(principal));
  } catch {
    /* ignore */
  }
}

/**
 * Returns a non-expired access token for the given principal, or null if none
 * is available. Does NOT trigger a new OAuth flow — callers should use
 * `startGoogleOAuth` for that.
 */
export function getStoredAccessToken(principal: string): string | null {
  const stored = readStoredToken(principal);
  if (!stored) return null;
  if (Date.now() >= stored.expiresAt - EXPIRY_BUFFER_MS) {
    clearStoredToken(principal);
    return null;
  }
  return stored.accessToken;
}

export function isGmailConnected(principal: string): boolean {
  return getStoredAccessToken(principal) !== null;
}

/** Forget the stored Gmail token for the given principal. */
export function disconnectGmail(principal: string): void {
  clearStoredToken(principal);
}

/**
 * Initiates the Google OAuth PKCE flow by redirecting the browser to Google's
 * authorization endpoint. After the user consents, Google redirects back to
 * this page with `?code=...&state=...`; `handleOAuthRedirect` resolves it.
 */
export async function startGoogleOAuth(principal: string): Promise<void> {
  const verifier = base64UrlEncode(randomBytes(32));
  const challenge = base64UrlEncode(await sha256(verifier));
  const state = base64UrlEncode(randomBytes(16));

  sessionStorage.setItem("teatime.oauth.verifier", verifier);
  sessionStorage.setItem("teatime.oauth.state", state);
  sessionStorage.setItem("teatime.oauth.principal", principal);

  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: GMAIL_SEND_SCOPE,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
    access_type: "online",
    prompt: "consent",
  });

  window.location.assign(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
  );
}

/**
 * If the current URL is an OAuth redirect (has ?code=...), exchange the code
 * for an access token, persist it for the principal that started the flow,
 * and strip the query params from the URL. Returns a structured result so the
 * caller can surface a friendly error in the UI when the flow fails.
 */
export async function handleOAuthRedirect(): Promise<OAuthRedirectResult> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) {
    return { principal: null, error: null };
  }

  const expectedState = sessionStorage.getItem("teatime.oauth.state");
  const verifier = sessionStorage.getItem("teatime.oauth.verifier");
  const principal = sessionStorage.getItem("teatime.oauth.principal");

  if (!verifier || !principal) {
    // Clean up transient OAuth session entries on this terminal-error path
    // AFTER the error code has been selected, so a failed first attempt does
    // not destroy the PKCE material before the existence check.
    sessionStorage.removeItem("teatime.oauth.state");
    sessionStorage.removeItem("teatime.oauth.verifier");
    sessionStorage.removeItem("teatime.oauth.principal");
    console.error("[TeaTime] OAuth redirect missing verifier/principal.");
    return { principal: null, error: "missing_verifier" };
  }
  if (expectedState !== state) {
    sessionStorage.removeItem("teatime.oauth.state");
    sessionStorage.removeItem("teatime.oauth.verifier");
    sessionStorage.removeItem("teatime.oauth.principal");
    console.error("[TeaTime] OAuth state mismatch — aborting token exchange.");
    return { principal: null, error: "state_mismatch" };
  }

  try {
    const body = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      code,
      code_verifier: verifier,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    });

    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });

    if (!response.ok) {
      sessionStorage.removeItem("teatime.oauth.state");
      sessionStorage.removeItem("teatime.oauth.verifier");
      sessionStorage.removeItem("teatime.oauth.principal");
      console.error(
        "[TeaTime] OAuth token exchange failed:",
        response.status,
        await response.text(),
      );
      return { principal: null, error: "token_exchange_failed" };
    }

    const token = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
    };

    if (typeof token.access_token !== "string") {
      sessionStorage.removeItem("teatime.oauth.state");
      sessionStorage.removeItem("teatime.oauth.verifier");
      sessionStorage.removeItem("teatime.oauth.principal");
      console.error("[TeaTime] OAuth token response missing access_token.");
      return { principal: null, error: "no_access_token" };
    }

    const expiresInMs =
      typeof token.expires_in === "number" && token.expires_in > 0
        ? token.expires_in * 1000
        : 3600_000;

    writeStoredToken(principal, {
      accessToken: token.access_token,
      expiresAt: Date.now() + expiresInMs,
    });

    // Clean up the transient OAuth session entries on the success path, AFTER
    // the token has been stored.
    sessionStorage.removeItem("teatime.oauth.state");
    sessionStorage.removeItem("teatime.oauth.verifier");
    sessionStorage.removeItem("teatime.oauth.principal");

    // Strip the OAuth query params (and any hash) from the address bar so the
    // clean bare origin matches the registered redirect URI on reload.
    window.history.replaceState({}, "", `${window.location.origin}`);
    return { principal, error: null };
  } catch (error) {
    sessionStorage.removeItem("teatime.oauth.state");
    sessionStorage.removeItem("teatime.oauth.verifier");
    sessionStorage.removeItem("teatime.oauth.principal");
    console.error("[TeaTime] OAuth token exchange threw:", error);
    return { principal: null, error: "network_error" };
  }
}

/** Re-exported for tests / diagnostics. */
export { base64UrlDecode };
