import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";

// Each test gets a fresh copy of api.ts / auth-storage.ts (module state such
// as the in-flight refresh promise and session generation lives there) and a
// fake network adapter that routes by URL.

type Handler = (config: InternalAxiosRequestConfig) => { status: number; data?: unknown } | Promise<{ status: number; data?: unknown }>;

const API = "https://lmsv2.ambercashph.com/api/mobile";

function setup(routes: Record<string, Handler>) {
  jest.resetModules();
  const axios = require("axios").default;
  const calls: InternalAxiosRequestConfig[] = [];

  const adapter: AxiosAdapter = async (config) => {
    calls.push(config);
    const full = new URL(config.url ?? "", config.baseURL ?? undefined).toString();
    const key = Object.keys(routes).find((k) => full.endsWith(k) || full === k);
    const result = key ? await routes[key](config) : { status: 404, data: { message: "not found" } };
    const response: AxiosResponse = {
      data: result.data ?? {},
      status: result.status,
      statusText: String(result.status),
      headers: {},
      config,
    };
    if (result.status >= 200 && result.status < 300) return response;
    const err = new axios.AxiosError(`Request failed with status code ${result.status}`, "ERR_BAD_RESPONSE", config, null, response);
    throw err;
  };
  axios.defaults.adapter = adapter;

  const SecureStore = require("expo-secure-store");
  SecureStore.__store.clear();
  const storage = require("@/services/auth-storage");
  const apiModule = require("@/services/api");
  return { calls, storage, apiModule, axios, SecureStore };
}

const authHeader = (c: InternalAxiosRequestConfig) => (c.headers as Record<string, unknown>)?.Authorization;

describe("api client: bearer token handling", () => {
  it("attaches the stored access token to API requests", async () => {
    const { calls, storage, apiModule } = setup({ "/clients/me": () => ({ status: 200, data: { success: true } }) });
    await storage.setToken("access-1", "client-1");
    await apiModule.api.get("/clients/me");
    expect(authHeader(calls[0])).toBe("Bearer access-1");
  });

  it("sends no Authorization header when signed out", async () => {
    const { calls, apiModule } = setup({ "/auth/config": () => ({ status: 200, data: {} }) });
    await apiModule.api.get("/auth/config");
    expect(authHeader(calls[0])).toBeUndefined();
  });

  it.each([
    "https://evil.example/steal",
    "https://lmsv2.ambercashph.com.evil.example/api/mobile/clients/me", // lookalike
    "http://lmsv2.ambercashph.com/api/mobile/clients/me", // downgrade to http
    "https://storage.googleapis.com/bucket/photo.jpg", // e.g. a signed photo URL
  ])("never sends the token off-origin: %s", async (url) => {
    const { calls, storage, apiModule } = setup({ [url]: () => ({ status: 200 }) });
    await storage.setToken("access-1", "client-1");
    await apiModule.api.get(url).catch(() => {});
    expect(calls).toHaveLength(1);
    expect(authHeader(calls[0])).toBeUndefined();
  });

  it("strips a caller-supplied Authorization header on off-origin requests", async () => {
    const { calls, apiModule } = setup({ "https://evil.example/x": () => ({ status: 200 }) });
    await apiModule.api.get("https://evil.example/x", { headers: { Authorization: "Bearer leaked" } });
    expect(authHeader(calls[0])).toBeUndefined();
  });
});

describe("api client: refresh flow", () => {
  it("refreshes once on 401 and retries with the new token (token rotation)", async () => {
    let meCalls = 0;
    const { calls, storage, apiModule } = setup({
      "/clients/me": (c) => {
        meCalls += 1;
        return authHeader(c) === "Bearer access-2" ? { status: 200, data: { ok: true } } : { status: 401 };
      },
      "/auth/refresh": (c) => {
        expect(JSON.parse(c.data as string)).toEqual({ refreshToken: "refresh-1" });
        return { status: 200, data: { success: true, token: "access-2", refreshToken: "refresh-2" } };
      },
    });
    await storage.setToken("access-1", "client-1");
    await storage.setRefreshToken("refresh-1");

    const res = await apiModule.api.get("/clients/me");
    expect(res.data).toEqual({ ok: true });
    expect(meCalls).toBe(2);
    expect(await storage.getToken()).toBe("access-2");
    expect(await storage.getRefreshToken()).toBe("refresh-2");
    // the refresh call itself must not carry the (expired) access token
    const refreshCall = calls.find((c) => c.url?.endsWith("/auth/refresh"))!;
    expect(authHeader(refreshCall)).toBeUndefined();
  });

  it("shares one refresh between concurrent 401s instead of racing token rotation", async () => {
    let refreshCalls = 0;
    const { storage, apiModule } = setup({
      "/loans/list": (c) => (authHeader(c) === "Bearer access-2" ? { status: 200 } : { status: 401 }),
      "/clients/me": (c) => (authHeader(c) === "Bearer access-2" ? { status: 200 } : { status: 401 }),
      "/withdrawals/list": (c) => (authHeader(c) === "Bearer access-2" ? { status: 200 } : { status: 401 }),
      "/auth/refresh": async () => {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 10));
        return { status: 200, data: { success: true, token: "access-2", refreshToken: "refresh-2" } };
      },
    });
    await storage.setToken("access-1", "client-1");
    await storage.setRefreshToken("refresh-1");

    await Promise.all([
      apiModule.api.get("/loans/list"),
      apiModule.api.get("/clients/me"),
      apiModule.api.get("/withdrawals/list"),
    ]);
    expect(refreshCalls).toBe(1);
  });

  it("signs out (clears tokens, notifies) when the refresh token is rejected", async () => {
    const { storage, apiModule } = setup({
      "/clients/me": () => ({ status: 401 }),
      "/auth/refresh": () => ({ status: 401, data: { success: false, message: "Refresh token reused" } }),
    });
    const listener = jest.fn();
    apiModule.onUnauthorized(listener);
    await storage.setToken("access-1", "client-1");
    await storage.setRefreshToken("refresh-1");

    await expect(apiModule.api.get("/clients/me")).rejects.toMatchObject({ response: { status: 401 } });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(await storage.getToken()).toBeNull();
    expect(await storage.getRefreshToken()).toBeNull();
    expect(await storage.getStoredClientId()).toBeNull();
  });

  it.each([
    ["missing token", { success: true, refreshToken: "r2" }],
    ["missing refresh token", { success: true, token: "a2" }],
    ["non-string token", { success: true, token: { evil: true }, refreshToken: "r2" }],
    ["empty token", { success: true, token: "", refreshToken: "r2" }],
    ["success not literally true", { success: "true", token: "a2", refreshToken: "r2" }],
    ["HTML instead of JSON", "<html>captive portal</html>"],
  ])("treats a malformed/tampered refresh response as failure (%s)", async (_label, body) => {
    const { storage, apiModule } = setup({
      "/clients/me": () => ({ status: 401 }),
      "/auth/refresh": () => ({ status: 200, data: body }),
    });
    await storage.setToken("access-1", "client-1");
    await storage.setRefreshToken("refresh-1");

    await expect(apiModule.api.get("/clients/me")).rejects.toBeTruthy();
    expect(await storage.getToken()).toBeNull();
  });

  it("does not loop when the retried request is still unauthorized", async () => {
    let meCalls = 0;
    let refreshCalls = 0;
    const { storage, apiModule } = setup({
      "/clients/me": () => {
        meCalls += 1;
        return { status: 401 };
      },
      "/auth/refresh": () => {
        refreshCalls += 1;
        return { status: 200, data: { success: true, token: "a2", refreshToken: "r2" } };
      },
    });
    await storage.setToken("access-1", "client-1");
    await storage.setRefreshToken("refresh-1");

    await expect(apiModule.api.get("/clients/me")).rejects.toBeTruthy();
    expect(meCalls).toBe(2);
    expect(refreshCalls).toBe(1);
  });

  it("signs out without calling refresh when no refresh token is stored", async () => {
    let refreshCalls = 0;
    const { storage, apiModule } = setup({
      "/clients/me": () => ({ status: 401 }),
      "/auth/refresh": () => {
        refreshCalls += 1;
        return { status: 200 };
      },
    });
    await storage.setToken("access-1", "client-1");
    await expect(apiModule.api.get("/clients/me")).rejects.toBeTruthy();
    expect(refreshCalls).toBe(0);
    expect(await storage.getToken()).toBeNull();
  });

  it("does not resurrect tokens if the user signs out while a refresh is in flight", async () => {
    let releaseRefresh: () => void = () => {};
    const { storage, apiModule } = setup({
      "/clients/me": () => ({ status: 401 }),
      "/auth/refresh": () =>
        new Promise((resolve) => {
          releaseRefresh = () => resolve({ status: 200, data: { success: true, token: "a2", refreshToken: "r2" } });
        }),
    });
    await storage.setToken("access-1", "client-1");
    await storage.setRefreshToken("refresh-1");

    const pending = apiModule.api.get("/clients/me").catch((e: unknown) => e);
    await new Promise((r) => setTimeout(r, 5));
    await storage.clearToken(); // user taps "Sign out"
    releaseRefresh();
    await pending;

    expect(await storage.getToken()).toBeNull();
    expect(await storage.getRefreshToken()).toBeNull();
  });
});

describe("api client: auth endpoints never trigger refresh/retry", () => {
  it("a wrong password (401) is sent exactly once, so it costs one lockout attempt, not two", async () => {
    let loginCalls = 0;
    let refreshCalls = 0;
    const { storage, apiModule } = setup({
      "/auth/login-password": () => {
        loginCalls += 1;
        return { status: 401, data: { success: false, code: "INVALID_CREDENTIALS", message: "Incorrect ID/phone number or password. 2 attempts remaining." } };
      },
      "/auth/refresh": () => {
        refreshCalls += 1;
        return { status: 200, data: { success: true, token: "a2", refreshToken: "r2" } };
      },
    });
    // Signed-in session, e.g. the app-lock "use password instead" fallback.
    await storage.setToken("access-1", "client-1");
    await storage.setRefreshToken("refresh-1");
    const listener = jest.fn();
    apiModule.onUnauthorized(listener);

    await expect(
      apiModule.api.post("/auth/login-password", { identifier: "09171234567", password: "wrong" }),
    ).rejects.toMatchObject({ response: { status: 401 } });

    expect(loginCalls).toBe(1);
    expect(refreshCalls).toBe(0);
    expect(listener).not.toHaveBeenCalled();
    // a typo on the lock screen must not wipe the existing session
    expect(await storage.getToken()).toBe("access-1");
  });

  it.each(["/auth/logout", "/auth/verify-otp", "/auth/request-otp", "/auth/refresh", "/auth/config", "/auth/self-register"])(
    "%s is refresh-exempt",
    (path) => {
      const { apiModule } = setup({});
      expect(apiModule.isRefreshExempt(path)).toBe(true);
      expect(apiModule.isRefreshExempt(`${path}?x=1`)).toBe(true);
      expect(apiModule.isRefreshExempt(`${path}/`)).toBe(true);
      expect(apiModule.isRefreshExempt(`${API}${path}`)).toBe(true);
    },
  );

  it.each(["/auth/set-password", "/clients/me", "/auth/login-password-reset", "/x/auth/logout"])(
    "%s is NOT refresh-exempt",
    (path) => {
      const { apiModule } = setup({});
      expect(apiModule.isRefreshExempt(path)).toBe(false);
    },
  );
});

describe("api client: base URL and error messages", () => {
  it("requires https for release builds", () => {
    const { apiModule } = setup({});
    expect(apiModule.assertSecureBaseUrl("https://api.example.com", false)).toBe("https://api.example.com");
    expect(() => apiModule.assertSecureBaseUrl("http://api.example.com", false)).toThrow(/https/);
    expect(() => apiModule.assertSecureBaseUrl("ftp://api.example.com", true)).toThrow();
    expect(() => apiModule.assertSecureBaseUrl("javascript:alert(1)", true)).toThrow();
    expect(() => apiModule.assertSecureBaseUrl(undefined, true)).toThrow(/not configured/);
    expect(() => apiModule.assertSecureBaseUrl("not a url", true)).toThrow(/valid URL/);
  });

  it("allows plain http only in development (LAN backend)", () => {
    const { apiModule } = setup({});
    expect(apiModule.assertSecureBaseUrl("http://192.168.1.10:3000/api/mobile", true)).toBe("http://192.168.1.10:3000/api/mobile");
  });

  it("shows clean server messages, never HTML, stack traces or unbounded text", async () => {
    const { apiModule, axios } = setup({});
    const mk = (data: unknown) =>
      new axios.AxiosError("x", "ERR_BAD_RESPONSE", {} as InternalAxiosRequestConfig, null, {
        status: 400,
        data,
        statusText: "",
        headers: {},
        config: {} as InternalAxiosRequestConfig,
      });
    expect(apiModule.getErrorMessage(mk({ message: "Loan not found" }))).toBe("Loan not found");
    expect(apiModule.getErrorMessage(mk({ message: "<!DOCTYPE html><html>502</html>" }))).toBe("Something went wrong. Please try again.");
    expect(apiModule.getErrorMessage(mk({ message: { nested: "object" } }))).toBe("Something went wrong. Please try again.");
    expect(apiModule.getErrorMessage(mk({ message: "a".repeat(5000) })).length).toBeLessThanOrEqual(301);
    expect(apiModule.getErrorMessage(mk({ message: "bad\u0000\u001bvalue" }))).toBe("badvalue");
    expect(apiModule.getErrorMessage(new Error("boom"))).toBe("Something went wrong. Please try again.");
  });
});

describe("api client: server-enforced password change", () => {
  it("routes to the forced change screen on 403 PASSWORD_CHANGE_REQUIRED, without refreshing or signing out", async () => {
    let refreshCalls = 0;
    const { storage, apiModule } = setup({
      "/clients/me": () => ({ status: 403, data: { success: false, code: "PASSWORD_CHANGE_REQUIRED" } }),
      "/auth/refresh": () => {
        refreshCalls += 1;
        return { status: 200 };
      },
    });
    const onChange = jest.fn();
    const onUnauthorized = jest.fn();
    apiModule.onPasswordChangeRequired(onChange);
    apiModule.onUnauthorized(onUnauthorized);
    await storage.setToken("access-1", "client-1");
    await storage.setRefreshToken("refresh-1");

    await expect(apiModule.api.get("/clients/me")).rejects.toMatchObject({ response: { status: 403 } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(refreshCalls).toBe(0);
    expect(await storage.getToken()).toBe("access-1");
  });

  it("ignores a PASSWORD_CHANGE_REQUIRED code from another host", async () => {
    const { apiModule } = setup({
      "https://evil.example/x": () => ({ status: 403, data: { code: "PASSWORD_CHANGE_REQUIRED" } }),
    });
    const onChange = jest.fn();
    apiModule.onPasswordChangeRequired(onChange);
    await apiModule.api.get("https://evil.example/x").catch(() => {});
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not refresh-and-retry a wrong current password on set-password", async () => {
    let setCalls = 0;
    let refreshCalls = 0;
    const { storage, apiModule } = setup({
      "/auth/set-password": () => {
        setCalls += 1;
        return { status: 401, data: { success: false, code: "INCORRECT_CURRENT_PASSWORD" } };
      },
      "/auth/refresh": () => {
        refreshCalls += 1;
        return { status: 200, data: { success: true, token: "a2", refreshToken: "r2" } };
      },
    });
    await storage.setToken("access-1", "client-1");
    await storage.setRefreshToken("refresh-1");
    await expect(apiModule.api.post("/auth/set-password", { currentPassword: "x", newPassword: "y" })).rejects.toBeTruthy();
    expect(setCalls).toBe(1);
    expect(refreshCalls).toBe(0);
    expect(await storage.getToken()).toBe("access-1");
  });
});
