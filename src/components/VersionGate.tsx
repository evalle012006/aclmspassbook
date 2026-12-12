import Constants from "expo-constants";
import React, { useEffect, useState } from "react";
import { Linking, Platform, Pressable, Text, View } from "react-native";
import { api } from "@/services/api";
import { compareVersions } from "@/utils/version";
import { hostOf, isSafeExternalUrl } from "@/utils/validation";

// The update link comes from the API. Only store links (or our own web
// origin) are ever opened — see isSafeExternalUrl.
const webAppHost = hostOf(Constants.expoConfig?.extra?.webAppOrigin as string | undefined);
export function safeUpdateUrl(url: unknown): string | null {
  return isSafeExternalUrl(url, webAppHost ? [webAppHost] : []) ? url : null;
}

type VersionInfo = {
  minVersion?: string | null;
  latestVersion?: string | null;
  updateUrl?: string | null;
  message?: string | null;
};

// Asks the server whether this app version is still allowed. Fails OPEN: if the
// check can't be made (offline, server error) the app just opens normally.
export function VersionGate({ children }: { children: React.ReactNode }) {
  const [info, setInfo] = useState<VersionInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const current = Constants.expoConfig?.version ?? "0.0.0";

  useEffect(() => {
    let alive = true;
    api
      .get("/app-version", { params: { platform: Platform.OS }, timeout: 6000 })
      .then((res) => {
        if (!alive || !res.data || typeof res.data !== "object") return;
        const raw = (res.data.data ?? res.data) as VersionInfo;
        setInfo({
          minVersion: typeof raw.minVersion === "string" ? raw.minVersion : null,
          latestVersion: typeof raw.latestVersion === "string" ? raw.latestVersion : null,
          updateUrl: safeUpdateUrl(raw.updateUrl),
          message: typeof raw.message === "string" ? raw.message.slice(0, 500) : null,
        });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const mustUpdate = !!info?.minVersion && compareVersions(current, info.minVersion) < 0;
  const canUpdate = !!info?.latestVersion && compareVersions(current, info.latestVersion) < 0;
  const openStore = () => {
    const url = safeUpdateUrl(info?.updateUrl);
    if (url) void Linking.openURL(url).catch(() => {});
  };

  if (mustUpdate) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "#ffffff" }}>
        <Text style={{ fontSize: 26, fontWeight: "700", color: "#111827", textAlign: "center" }}>Please update the app</Text>
        <Text style={{ fontSize: 18, color: "#374151", textAlign: "center", marginTop: 12, lineHeight: 26 }}>
          {info?.message || "A new version is needed to keep using the app."}
        </Text>
        {info?.updateUrl ? (
          <Pressable
            onPress={openStore}
            accessibilityRole="button"
            style={{ marginTop: 24, backgroundColor: "#0c5bb8", paddingVertical: 16, paddingHorizontal: 32, borderRadius: 14, minHeight: 56, justifyContent: "center" }}
          >
            <Text style={{ color: "#ffffff", fontSize: 18, fontWeight: "700" }}>Update now</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {canUpdate && !dismissed ? (
        <View style={{ backgroundColor: "#fef3c7", paddingTop: 48, paddingBottom: 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text style={{ flex: 1, fontSize: 16, color: "#78350f" }}>A new version of the app is available.</Text>
          {info?.updateUrl ? (
            <Pressable onPress={openStore} style={{ paddingVertical: 10, paddingHorizontal: 14, minHeight: 48, justifyContent: "center" }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: "#0c5bb8" }}>Update</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => setDismissed(true)} style={{ paddingVertical: 10, paddingHorizontal: 10, minHeight: 48, justifyContent: "center" }}>
            <Text style={{ fontSize: 16, color: "#78350f" }}>Later</Text>
          </Pressable>
        </View>
      ) : null}
      {children}
    </View>
  );
}
