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

const REDIRECT_URI = `${window.location.origin}${window.location.pathname}`;

/** Buffer (ms) subtracted from token expiry to treat tokens as expired early. */
const EXPIRY_BUFFER_MS = 60_000;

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
 * and strip the query params from the URL. Returns the principal whose token
 * was refreshed, or null if this wasn't an OAuth redirect.
 */
export async function handleOAuthRedirect(): Promise<string | null> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return null;

  const expectedState = sessionStorage.getItem("teatime.oauth.state");
  const verifier = sessionStorage.getItem("teatime.oauth.verifier");
  const principal = sessionStorage.getItem("teatime.oauth.principal");

  // Clean up the transient OAuth session entries regardless of outcome.
  sessionStorage.removeItem("teatime.oauth.state");
  sessionStorage.removeItem("teatime.oauth.verifier");
  sessionStorage.removeItem("teatime.oauth.principal");

  if (!verifier || !principal) return null;
  if (expectedState !== state) {
    console.error("[TeaTime] OAuth state mismatch — aborting token exchange.");
    return null;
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
      console.error(
        "[TeaTime] OAuth token exchange failed:",
        response.status,
        await response.text(),
      );
      return null;
    }

    const token = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
    };

    if (typeof token.access_token !== "string") {
      console.error("[TeaTime] OAuth token response missing access_token.");
      return null;
    }

    const expiresInMs =
      typeof token.expires_in === "number" && token.expires_in > 0
        ? token.expires_in * 1000
        : 3600_000;

    writeStoredToken(principal, {
      accessToken: token.access_token,
      expiresAt: Date.now() + expiresInMs,
    });

    // Strip the OAuth query params from the address bar.
    window.history.replaceState({}, "", window.location.pathname);
    return principal;
  } catch (error) {
    console.error("[TeaTime] OAuth token exchange threw:", error);
    return null;
  }
}

/** Re-exported for tests / diagnostics. */
export { base64UrlDecode };
