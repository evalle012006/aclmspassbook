import { Card, SettingRow } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";

export default function MoreScreen() {
  const { signOut } = useAuth();

  function confirmSignOut() {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => signOut() },
    ]);
  }

  const go = (href: string) => () => router.push(href as Href);

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Card>
        <SettingRow icon="qr-code" label="My QR Code" hint="Show this when you pay" onPress={go("/(app)/qr")} />
        <View className="h-px bg-gray-100" />
        <SettingRow icon="document-text" label="My Loan Application" hint="See where your application is" onPress={go("/(app)/applications")} />
        <View className="h-px bg-gray-100" />
        <SettingRow icon="person" label="My Profile" hint="Your details and security" onPress={go("/(app)/profile")} />
        <View className="h-px bg-gray-100" />
        <SettingRow icon="key" label="Change Password" onPress={go("/(app)/change-password")} />
      </Card>

      <Card>
        <View className="flex-row items-center gap-3 mb-2">
          <Ionicons name="help-buoy" size={28} color="#0f6fde" />
          <Text className="text-gray-900 text-lg font-semibold">Need help?</Text>
        </View>
        <Text className="text-gray-700 text-base leading-6">
          For questions about a payment, your savings or your account, please talk to your Loan Officer or your Branch Manager.
        </Text>
      </Card>

      <Pressable
        onPress={confirmSignOut}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        className="min-h-[56px] rounded-2xl bg-white border-2 border-danger flex-row items-center justify-center gap-2"
      >
        <Ionicons name="log-out-outline" size={24} color="#dc2626" />
        <Text className="text-danger text-lg font-semibold">Sign out</Text>
      </Pressable>

      <View className="items-center mt-2 mb-6">
        <Text className="text-gray-600 text-sm">© {new Date().getFullYear()} AmberCash PH</Text>
        <Text className="text-gray-600 text-sm mt-1">Version {Constants.expoConfig?.version ?? "1.0.0"}</Text>
      </View>
    </ScrollView>
  );
}
