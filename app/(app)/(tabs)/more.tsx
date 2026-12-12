import { Card, SettingRow } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { usePrefs, type TextSize } from "@/context/PreferencesContext";
import type { Language } from "@/utils/i18n";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import { useClientProfile } from "@/hooks/useClientData";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";

export default function MoreScreen() {
  const { signOut } = useAuth();
  const { data: profile } = useClientProfile();
  const { t, textSize, setTextSize, language, setLanguage } = usePrefs();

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
        <SettingRow icon="qr-code" label={t("more.qr")} hint={t("more.qrHint")} onPress={go("/(app)/qr")} />
        <View className="h-px bg-gray-100" />
        {profile?.groupLeader && (
          <>
            <SettingRow icon="people" label={t("more.groupCollect")} hint={t("more.groupCollectHint")} onPress={go("/(app)/group-collection")} />
            <View className="h-px bg-gray-100" />
          </>
        )}
        <SettingRow icon="document-text" label={t("more.app")} hint={t("more.appHint")} onPress={go("/(app)/applications")} />
        <View className="h-px bg-gray-100" />
        <SettingRow icon="person" label={t("more.profile")} hint={t("more.profileHint")} onPress={go("/(app)/profile")} />
        <View className="h-px bg-gray-100" />
        <SettingRow icon="key" label={t("more.password")} onPress={go("/(app)/change-password")} />
        <View className="h-px bg-gray-100" />
        <SettingRow icon="help-circle" label={t("more.help")} hint={t("more.helpHint")} onPress={go("/(app)/help")} />
        <View className="h-px bg-gray-100" />
        <SettingRow
          icon="play-circle"
          label={t("more.tour")}
          onPress={() => {
            router.push("/(app)/welcome" as Href);
          }}
        />
      </Card>

      <Card>
        <Text className="text-gray-900 text-lg font-semibold mb-2">{t("more.textSize")}</Text>
        <Choice
          value={textSize}
          onChange={(v) => setTextSize(v as TextSize)}
          options={[
            { value: "normal", label: t("size.normal") },
            { value: "large", label: t("size.large") },
            { value: "xlarge", label: t("size.xlarge") },
          ]}
        />
        <Text className="text-gray-900 text-lg font-semibold mt-4 mb-2">{t("more.language")}</Text>
        <Choice
          value={language}
          onChange={(v) => setLanguage(v as Language)}
          options={[
            { value: "en", label: t("lang.en") },
            { value: "fil", label: t("lang.fil") },
          ]}
        />
      </Card>

      <Card>
        <View className="flex-row items-center gap-3 mb-2">
          <Ionicons name="help-buoy" size={28} color="#0f6fde" />
          <Text className="text-gray-900 text-lg font-semibold">{t("more.needHelp")}</Text>
        </View>
        <Text className="text-gray-700 text-base leading-6">
          {t("more.needHelpBody")}
        </Text>
      </Card>

      <Pressable
        onPress={confirmSignOut}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        className="min-h-[56px] rounded-2xl bg-white border-2 border-danger flex-row items-center justify-center gap-2"
      >
        <Ionicons name="log-out-outline" size={24} color="#dc2626" />
        <Text className="text-danger text-lg font-semibold">{t("more.signOut")}</Text>
      </Pressable>

      <View className="items-center mt-2 mb-6">
        <Text className="text-gray-600 text-sm">© {new Date().getFullYear()} AmberCash PH</Text>
        <Text className="text-gray-600 text-sm mt-1">Version {Constants.expoConfig?.version ?? "1.0.0"}</Text>
      </View>
    </ScrollView>
  );
}

function Choice({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <View className="flex-row gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            className={`flex-1 min-h-[52px] rounded-xl items-center justify-center border-2 px-1 ${on ? "bg-brand-500 border-brand-500" : "bg-white border-gray-300"}`}
          >
            <Text className={`text-base font-semibold ${on ? "text-white" : "text-gray-800"}`}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
