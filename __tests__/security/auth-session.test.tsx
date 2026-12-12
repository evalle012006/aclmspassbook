import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

jest.mock("@/services/auth-service", () => ({
  logout: jest.fn(async () => {}),
}));

import * as SecureStoreMock from "expo-secure-store";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import * as storage from "@/services/auth-storage";
import { logout } from "@/services/auth-service";

const SecureStore = SecureStoreMock as unknown as {
  __store: Map<string, string>;
  getItemAsync: jest.Mock;
};

function wrapperWith(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    );
  };
}

async function mountAuth(queryClient = new QueryClient()) {
  const hook = await renderHook(() => useAuth(), { wrapper: wrapperWith(queryClient) });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

beforeEach(() => {
  SecureStore.__store.clear();
  jest.clearAllMocks();
});

describe("session persistence", () => {
  it("starts signed out with empty storage", async () => {
    const { result } = await mountAuth();
    expect(result.current.isSignedIn).toBe(false);
    expect(result.current.mustChangePassword).toBe(false);
  });

  it("does not treat a token without a client id as a session (partial/tampered storage)", async () => {
    await SecureStore.__store.set("ambercash_client_token", "access-1");
    const { result } = await mountAuth();
    expect(result.current.isSignedIn).toBe(false);
  });

  it("fails closed (signed out) when secure storage can't be read", async () => {
    SecureStore.getItemAsync.mockRejectedValueOnce(new Error("keychain locked"));
    const { result } = await mountAuth();
    expect(result.current.isSignedIn).toBe(false);
  });
});

describe("forced password change (staff-issued temporary password)", () => {
  it("persists the flag at sign-in so it survives an app restart", async () => {
    const first = await mountAuth();
    await act(async () => {
      await first.result.current.signIn("access-1", "refresh-1", "client-1", { mustChangePassword: true });
    });
    expect(first.result.current.isSignedIn).toBe(true);
    expect(first.result.current.mustChangePassword).toBe(true);
    await first.unmount();

    // "Kill the app on the change-password screen and reopen it."
    const second = await mountAuth();
    expect(second.result.current.isSignedIn).toBe(true);
    expect(second.result.current.mustChangePassword).toBe(true);
  });

  it("clears the flag only after the password is actually changed", async () => {
    const { result } = await mountAuth();
    await act(async () => {
      await result.current.signIn("a", "r", "c", { mustChangePassword: true });
    });
    await act(async () => {
      await result.current.markPasswordChanged();
    });
    expect(result.current.mustChangePassword).toBe(false);
    expect(await storage.getMustChangePassword()).toBe(false);
  });

  it("a normal login does not set the flag, and a stale flag from an earlier login is overwritten", async () => {
    await storage.setMustChangePassword(true);
    const { result } = await mountAuth();
    await act(async () => {
      await result.current.signIn("a", "r", "c");
    });
    expect(result.current.mustChangePassword).toBe(false);
    expect(await storage.getMustChangePassword()).toBe(false);
  });

  it("only a literal true sets the flag", async () => {
    const { result } = await mountAuth();
    await act(async () => {
      await result.current.signIn("a", "r", "c", { mustChangePassword: "yes" as unknown as boolean });
    });
    expect(result.current.mustChangePassword).toBe(false);
  });
});

describe("server-reported password change", () => {
  it("a 403 PASSWORD_CHANGE_REQUIRED from the API sets and persists the flag", async () => {
    const api = require("@/services/api");
    const spy = jest.spyOn(api, "onPasswordChangeRequired");
    const { result } = await mountAuth();
    await act(async () => {
      await result.current.signIn("a", "r", "c");
    });
    const listener = spy.mock.calls.map((c) => c[0]).filter(Boolean).pop() as () => void;
    await act(async () => {
      listener();
    });
    expect(result.current.mustChangePassword).toBe(true);
    await waitFor(async () => expect(await storage.getMustChangePassword()).toBe(true));
    spy.mockRestore();
  });
});

describe("sign-out", () => {
  it("revokes the refresh token server-side and wipes every session secret locally", async () => {
    const { result } = await mountAuth();
    await act(async () => {
      await result.current.signIn("access-1", "refresh-1", "client-1", { mustChangePassword: true });
    });
    await storage.setBiometricPreference(true);

    await act(async () => {
      await result.current.signOut();
    });

    expect(logout).toHaveBeenCalledWith("refresh-1");
    expect(result.current.isSignedIn).toBe(false);
    expect(await storage.getToken()).toBeNull();
    expect(await storage.getRefreshToken()).toBeNull();
    expect(await storage.getStoredClientId()).toBeNull();
    expect(await storage.getMustChangePassword()).toBe(false);
    // device-level preference intentionally kept
    expect(await storage.getBiometricPreference()).toBe(true);
  });

  it("still signs out locally when the network/logout call fails", async () => {
    (logout as jest.Mock).mockRejectedValueOnce(new Error("offline"));
    const { result } = await mountAuth();
    await act(async () => {
      await result.current.signIn("access-1", "refresh-1", "client-1");
    });
    await act(async () => {
      await result.current.signOut();
    });
    expect(result.current.isSignedIn).toBe(false);
    expect(await storage.getToken()).toBeNull();
  });

  it("drops the previous client's cached data on sign-in and sign-out", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(["client-profile"], { fullName: "Previous Client" });
    const { result } = await mountAuth(queryClient);

    await act(async () => {
      await result.current.signIn("a", "r", "client-2");
    });
    expect(queryClient.getQueryData(["client-profile"])).toBeUndefined();

    queryClient.setQueryData(["loans"], [{ _id: "l1" }]);
    await act(async () => {
      await result.current.signOut();
    });
    expect(queryClient.getQueryData(["loans"])).toBeUndefined();
  });
});

describe("auth-storage", () => {
  it("bumps the session generation on sign-in and sign-out (guards late refresh writes)", async () => {
    const g0 = storage.getSessionGeneration();
    await storage.setToken("a", "c");
    const g1 = storage.getSessionGeneration();
    await storage.clearToken();
    const g2 = storage.getSessionGeneration();
    expect(g1).toBeGreaterThan(g0);
    expect(g2).toBeGreaterThan(g1);
  });

  it("stores secrets only through SecureStore on native", async () => {
    await storage.setToken("access-secret", "client-1");
    await storage.setRefreshToken("refresh-secret");
    expect(SecureStore.__store.get("ambercash_client_token")).toBe("access-secret");
    expect(SecureStore.__store.get("ambercash_refresh_token")).toBe("refresh-secret");
  });
});
