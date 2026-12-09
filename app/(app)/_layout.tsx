import { AppLockGate } from "@/components/AppLockGate";
import { BackButton } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(active: IconName, inactive: IconName) {
  // eslint-disable-next-line react/display-name
  return ({ color, focused }: { color: import("react-native").ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? active : inactive} size={28} color={color as string} />
  );
}

export default function AppLayout() {
  const { isSignedIn, isLoading } = useAuth();

  // Guards direct deep-links into (app)/* when signed out — not just the
  // root index.tsx redirect, since Expo Router allows navigating straight
  // to a nested route.
  if (!isLoading && !isSignedIn) {
    return <Redirect href="/(auth)/login" />;
  }

  // Four large, labeled tabs. Everything else (QR, loan application, profile,
  // password) is reached from Home or More, with a visible Back button.
  const backHeader = { headerLeft: () => <BackButton /> };

  return (
    <AppLockGate>
      <Tabs
        screenOptions={{
          headerShown: true,
          headerTitleStyle: { fontSize: 20, fontWeight: "700" },
          tabBarActiveTintColor: "#0c5bb8",
          tabBarInactiveTintColor: "#4b5563",
          tabBarLabelStyle: { fontSize: 14, fontWeight: "600" },
          tabBarStyle: { paddingTop: 6 },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{ title: "Home", headerShown: false, tabBarIcon: tabIcon("home", "home-outline") }}
        />
        <Tabs.Screen
          name="loans/index"
          options={{ title: "Loans", headerTitle: "My Loans", tabBarIcon: tabIcon("cash", "cash-outline") }}
        />
        <Tabs.Screen
          name="savings"
          options={{ title: "Savings", headerTitle: "My Savings", tabBarIcon: tabIcon("wallet", "wallet-outline") }}
        />
        <Tabs.Screen
          name="more"
          options={{ title: "More", headerTitle: "More", tabBarIcon: tabIcon("menu", "menu-outline") }}
        />

        {/* Reached from Home / More — not in the tab bar. */}
        <Tabs.Screen name="qr" options={{ href: null, title: "My QR Code", ...backHeader }} />
        <Tabs.Screen name="applications" options={{ href: null, title: "My Loan Application", ...backHeader }} />
        <Tabs.Screen name="profile" options={{ href: null, title: "My Profile", ...backHeader }} />
        <Tabs.Screen name="loans/[loanId]/payments" options={{ href: null, headerLeft: () => <BackButton fallback="/(app)/loans" /> }} />
        <Tabs.Screen name="change-password" options={{ href: null, ...backHeader }} />
      </Tabs>
    </AppLockGate>
  );
}
