import Constants from "expo-constants";
import { Platform } from "react-native";
import { api } from "./api";
import { getToken } from "./auth-storage";

let lastSent = 0;
let sentCount = 0;

// Fire-and-forget crash/error report. Only works for signed-in users (the
// server endpoint is authenticated). Rate-limited so a render loop can't spam.
export async function reportError(error: unknown, opts: { screen?: string; fatal?: boolean } = {}) {
  try {
    const now = Date.now();
    if (sentCount >= 10 || now - lastSent < 3000) return;
    if (!(await getToken())) return;
    lastSent = now;
    sentCount += 1;
    const e = error instanceof Error ? error : new Error(String(error));
    await api.post("/diagnostics/log", {
      // Bounded so a huge message/stack can't turn the reporter into a
      // bandwidth or log-storage problem.
      message: String(e.message ?? "").slice(0, 1000),
      stack: e.stack ? String(e.stack).slice(0, 8000) : undefined,
      screen: opts.screen,
      fatal: !!opts.fatal,
      appVersion: Constants.expoConfig?.version,
      platform: Platform.OS,
      osVersion: String(Platform.Version),
    });
  } catch {
    // Never let error reporting cause another error.
  }
}

export function installGlobalErrorHandler() {
  const g = globalThis as unknown as {
    ErrorUtils?: {
      getGlobalHandler: () => (e: unknown, fatal?: boolean) => void;
      setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void;
    };
  };
  const utils = g.ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((e, fatal) => {
    void reportError(e, { fatal: !!fatal });
    previous(e, fatal);
  });
}
