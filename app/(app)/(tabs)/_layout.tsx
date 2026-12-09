import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { usePrefs } from "@/context/PreferencesContext";

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(active: IconName, inactive: IconName) {
  // eslint-disable-next-line react/display-name
  return ({ color, focused }: { color: import("react-native").ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? active : inactive} size={28} color={color as string} />
  );
}

// Four large, labeled tabs. Everything else (QR, loan application, profile,
// password, payment history) is a normal screen pushed on top of these from
// the parent Stack in ../_layout.tsx, so it gets a real Back button and
// doesn't depend on hidden-tab behavior (which changed in Expo SDK 58).
export default function TabsLayout() {
  const { t } = usePrefs();
  return (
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
      <Tabs.Screen name="home" options={{ title: t("tab.home"), headerShown: false, tabBarIcon: tabIcon("home", "home-outline") }} />
      <Tabs.Screen name="loans" options={{ title: t("tab.loans"), headerTitle: t("title.myLoans"), tabBarIcon: tabIcon("cash", "cash-outline") }} />
      <Tabs.Screen name="savings" options={{ title: t("tab.savings"), headerTitle: t("title.mySavings"), tabBarIcon: tabIcon("wallet", "wallet-outline") }} />
      <Tabs.Screen name="more" options={{ title: t("tab.more"), headerTitle: t("title.more"), tabBarIcon: tabIcon("menu", "menu-outline") }} />
    </Tabs>
  );
}
