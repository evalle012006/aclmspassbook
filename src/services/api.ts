import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import Constants from "expo-constants";
import {
  clearToken,
  getRefreshToken,
  getSessionGeneration,
  getToken,
  setAccessToken,
  setRefreshToken,
} from "./auth-storage";

const configuredBaseURL = Constants.expoConfig?.extra?.apiBaseUrl as string | undefined;

// Release builds must only ever talk to the API over TLS: the bearer token,
// refresh token, passwords and OTP codes all travel in these requests. Plain
// http is tolerated in development (a LAN backend) and nowhere else.
export function assertSecureBaseUrl(url: string | undefined, isDev: boolean): string {
  if (!url) throw new Error("apiBaseUrl is not configured (app.json > expo.extra.apiBaseUrl).");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`apiBaseUrl is not a valid URL: ${url}`);
  }
  if (parsed.protocol === "https:") return url;
  if (parsed.protocol === "http:" && isDev) return url;
  throw new Error("apiBaseUrl must use https in release builds.");
}

const isDev = typeof __DEV__ !== "undefined" && __DEV__;
const baseURL = assertSecureBaseUrl(configuredBaseURL, isDev);
const apiOrigin = new URL(baseURL).origin;

export const api = axios.create({
  baseURL,
  timeout: 15000,
});

// A separate, bare instance for the refresh call itself — it must NOT carry
// the request/response interceptors below, or a failed refresh would trigger
// another refresh attempt on itself.
const refreshClient = axios.create({ baseURL, timeout: 15000 });

// True only when the request will actually go to our API. axios lets a call
// pass an absolute URL that overrides baseURL; without this check, any such
// call (a signed photo URL, a store link, a mistake) would carry the user's
// bearer token to a third-party host.
export function isApiRequest(config: Pick<InternalAxiosRequestConfig, "url" | "baseURL">): boolean {
  const url = config.url ?? "";
  try {
    const resolved = new URL(url, config.baseURL ?? baseURL);
    return resolved.origin === apiOrigin;
  } catch {
    return false;
  }
}

// Auth endpoints must never go through the 401 → refresh → retry path:
//  - a wrong password returns 401; retrying it after a refresh would send
//    the same wrong password again and burn a second lockout attempt on the
//    server (3 attempts max), and
//  - logout carries the refresh token in its body; refreshing first would
//    rotate that token and then send the old, now-invalid one.
// set-password is NOT here: it is an authenticated call that legitimately
// needs a refreshed access token.
const NO_REFRESH_PATHS = [
  "/auth/login-password",
  "/auth/request-otp",
  "/auth/verify-otp",
  "/auth/self-register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/config",
];

export function isRefreshExempt(url: string | undefined): boolean {
  if (!url) return false;
  let path = url;
  try {
    path = new URL(url, baseURL).pathname;
    const basePath = new URL(baseURL).pathname.replace(/\/$/, "");
    if (basePath && path.startsWith(basePath)) path = path.slice(basePath.length);
  } catch {
    // fall through with the raw value
  }
  path = path.split("?")[0].replace(/\/$/, "");
  return NO_REFRESH_PATHS.includes(path);
}

api.interceptors.request.use(async (config) => {
  if (!isApiRequest(config)) {
    // Never forward credentials off-origin.
    if (config.headers) delete config.headers.Authorization;
    return config;
  }
  const token = await getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

type UnauthorizedListener = () => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export function onUnauthorized(listener: UnauthorizedListener) {
  unauthorizedListener = listener;
}

// The server refuses every route but set-password while the account still has
// a staff-issued temporary password (403 PASSWORD_CHANGE_REQUIRED). The app
// normally knows this from the login response, but the server is the source
// of truth (e.g. a staff reset during a live session), so any such response
// routes the user to the forced change screen.
export const PASSWORD_CHANGE_REQUIRED_CODE = "PASSWORD_CHANGE_REQUIRED";
let passwordChangeRequiredListener: (() => void) | null = null;
export function onPasswordChangeRequired(listener: (() => void) | null) {
  passwordChangeRequiredListener = listener;
}

// 401s that mean "your input was wrong", not "your session expired". Retrying
// them after a refresh would just send the same wrong value again.
const NON_SESSION_401_CODES = ["INCORRECT_CURRENT_PASSWORD", "INVALID_CREDENTIALS"];

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.length > 0 && v.length < 8192;
}

// Concurrent requests can all hit 401 around the same moment (React Query
// fires several queries in parallel) — without this, each one would start
// its own refresh call and race to rotate the same refresh token, and the
// backend's rotation means only the first would succeed. One shared in-flight
// promise means every 401 waits on the same refresh instead of racing it.
let refreshPromise: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  const generationAtStart = getSessionGeneration();
  const storedRefreshToken = await getRefreshToken();
  if (!storedRefreshToken) return null;

  try {
    const { data } = await refreshClient.post("/auth/refresh", { refreshToken: storedRefreshToken });
    if (data?.success === true && isNonEmptyString(data.token) && isNonEmptyString(data.refreshToken)) {
      // The user signed out (or a different session signed in) while this
      // request was in flight — don't resurrect the old session's tokens.
      if (getSessionGeneration() !== generationAtStart) return null;
      await setAccessToken(data.token);
      await setRefreshToken(data.refreshToken);
      return data.token;
    }
    return null;
  } catch {
    return null;
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const responseCode = (error.response?.data as { code?: unknown } | undefined)?.code;

    if (error.response?.status === 403 && responseCode === PASSWORD_CHANGE_REQUIRED_CODE && error.config && isApiRequest(error.config)) {
      passwordChangeRequiredListener?.();
      return Promise.reject(error);
    }

    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retried &&
      !(typeof responseCode === "string" && NON_SESSION_401_CODES.includes(responseCode)) &&
      isApiRequest(originalRequest) &&
      !isRefreshExempt(originalRequest.url)
    ) {
      originalRequest._retried = true; // never retry the same request twice
      const generationAtStart = getSessionGeneration();

      if (!refreshPromise) {
        refreshPromise = performRefresh().finally(() => {
          refreshPromise = null;
        });
      }

      const newToken = await refreshPromise;

      if (newToken) {
        originalRequest.headers = originalRequest.headers ?? {};
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      }

      // Refresh itself failed (expired/revoked/reused refresh token) —
      // this is the actual "session is over" case, not just an expired
      // access token, so now we sign the user out for real. Skip it if a new
      // session started meanwhile; that one is still valid.
      if (getSessionGeneration() === generationAtStart) {
        await clearToken();
        unauthorizedListener?.();
      }
    }

    return Promise.reject(error);
  }
);

// Server messages are shown to the user verbatim, so cap and clean them: a
// misbehaving proxy or error page can return an HTML document or a stack
// trace as `message`, and none of that belongs on screen.
const MAX_ERROR_MESSAGE_LENGTH = 300;
export function sanitizeServerMessage(message: unknown): string | null {
  if (typeof message !== "string") return null;
  const cleaned = message.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").trim();
  if (!cleaned || /<\s*(html|body|script|!doctype)/i.test(cleaned)) return null;
  return cleaned.length > MAX_ERROR_MESSAGE_LENGTH ? `${cleaned.slice(0, MAX_ERROR_MESSAGE_LENGTH)}…` : cleaned;
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown } | undefined;
    const message = sanitizeServerMessage(data?.message);
    if (message) return message;
    if (error.code === "ECONNABORTED") return "Request timed out. Check your connection.";
    if (!error.response) return "Can't reach the server. Check your connection.";
  }
  return "Something went wrong. Please try again.";
}
