/**
 * The "token" cookie only tells the route guard (src/middleware.ts) that someone is signed in.
 * The app itself reads the token from the Redux store (kept in localStorage). Both are always
 * written together through these helpers, and AuthSync (lib/Provider.tsx) re-aligns them on
 * every page load, so the guard and the app never disagree.
 */

const COOKIE = "token";
/** Renewed on every visit, so it only runs out after 30 days without opening the site. */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const secureFlag = (): string =>
  typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";

export const writeTokenCookie = (token: string): void => {
  if (typeof document === "undefined") return;
  document.cookie = `${COOKIE}=${encodeURIComponent(token)}; path=/; max-age=${MAX_AGE_SECONDS}; SameSite=Lax${secureFlag()}`;
};

export const clearTokenCookie = (): void => {
  if (typeof document === "undefined") return;
  document.cookie = `${COOKIE}=; path=/; max-age=0; SameSite=Lax${secureFlag()}`;
};

/**
 * Where to go after signing in: the page the guard sent the user away from (?next=/messages),
 * or the home page. Only same-site paths are accepted.
 */
/**
 * Where a visitor was when the site asked them to sign in or create an account. It is kept for the
 * browser tab only (sessionStorage), so it survives sign-up, the e-mail code and profile creation,
 * and is dropped after one hour.
 */
const RETURN_KEY = "returnTo";
const RETURN_MAX_AGE_MS = 60 * 60 * 1000;

export const rememberReturnPath = (path: string | null | undefined): void => {
  if (typeof window === "undefined" || !path || !path.startsWith("/") || path.startsWith("//")) return;
  try {
    window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    /* storage blocked: the visitor simply lands on the home page afterwards */
  }
};

export const peekReturnPath = (): string | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(RETURN_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { path?: string; at?: number };
    if (!saved.at || Date.now() - saved.at > RETURN_MAX_AGE_MS) return null;
    return safeNextPath(saved.path);
  } catch {
    return null;
  }
};

export const clearReturnPath = (): void => {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(RETURN_KEY);
  } catch {
    /* ignore */
  }
};

/** Read the remembered page once and forget it. */
export const takeReturnPath = (): string | null => {
  const path = peekReturnPath();
  clearReturnPath();
  return path;
};

export const safeNextPath = (next: string | null | undefined): string | null =>
  next && next.startsWith("/") && !next.startsWith("//") ? next : null;
