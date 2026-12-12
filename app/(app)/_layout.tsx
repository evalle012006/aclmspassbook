import { AppLockGate } from "@/components/AppLockGate";
import { useAuth } from "@/context/AuthContext";
import { usePrefs } from "@/context/PreferencesContext";
import { Redirect, Stack } from "expo-router";

export default function AppLayout() {
  const { isSignedIn, isLoading, mustChangePassword } = useAuth();
  const { t } = usePrefs();

  // Guards direct deep-links into (app)/* when signed out — not just the
  // root index.tsx redirect, since Expo Router allows navigating straight
  // to a nested route.
  if (!isLoading && !isSignedIn) {
    return <Redirect href="/(auth)/login" />;
  }

  // A staff-issued temporary password must be replaced before ANY app
  // screen is reachable — including via deep link or after killing the app
  // on the change-password screen. The flag is persisted (auth-storage), so
  // this holds across restarts. NOTE: the backend does not enforce this yet;
  // until it does, this is a client-side control only.
  if (!isLoading && isSignedIn && mustChangePassword) {
    return <Redirect href="/(auth)/force-change-password" />;
  }

  return (
    <AppLockGate>
      <Stack
        screenOptions={{
          headerTitleStyle: { fontSize: 20, fontWeight: "700" },
          headerTintColor: "#0c5bb8",
          headerStyle: { backgroundColor: "#ffffff" },
          headerBackTitle: "Back",
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="qr" options={{ title: "My QR Code" }} />
        <Stack.Screen name="group-collection" options={{ title: t("more.groupCollect") }} />
        <Stack.Screen name="applications" options={{ title: "My Loan Application" }} />
        <Stack.Screen name="profile" options={{ title: "My Profile" }} />
        <Stack.Screen name="change-password" options={{ title: "Change Password" }} />
        <Stack.Screen name="loans/[loanId]/payments" options={{ title: t("title.payments") }} />
        <Stack.Screen name="help" options={{ title: t("title.help") }} />
        <Stack.Screen name="welcome" options={{ headerShown: false, presentation: "fullScreenModal" }} />
      </Stack>
    </AppLockGate>
  );
}
