import { Text } from "@/components/AppText";
import { BigButton } from "@/components/ui";
import { usePrefs } from "@/context/PreferencesContext";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const STEPS = [
  {
    icon: "wallet" as const,
    title: { en: "See your balance", fil: "Tingnan ang balanse ninyo" },
    body: {
      en: "The Home screen shows today's payment and how much of your loan is left.",
      fil: "Ipinapakita ng Home ang bayad ngayon at kung magkano pa ang natitira sa loan ninyo.",
    },
  },
  {
    icon: "qr-code" as const,
    title: { en: "Show your QR code", fil: "Ipakita ang QR code ninyo" },
    body: {
      en: "Tap “Show my QR” and show it to your Loan Officer when you pay.",
      fil: "Pindutin ang “Ipakita ang QR ko” at ipakita sa Loan Officer kapag magbabayad.",
    },
  },
  {
    icon: "help-buoy" as const,
    title: { en: "Payments, savings and help", fil: "Bayad, ipon at tulong" },
    body: {
      en: "Use the tabs at the bottom to see your payments and savings. Open More for help and text size.",
      fil: "Gamitin ang mga tab sa ibaba para makita ang bayad at ipon. Buksan ang More para sa tulong at laki ng letra.",
    },
  },
];

export default function WelcomeScreen() {
  const { language, t, setTourSeen } = usePrefs();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  const finish = () => {
    setTourSeen(true);
    if (router.canGoBack()) router.back();
    else router.replace("/(app)/(tabs)/home");
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#ffffff", paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 20 }}>
        <Ionicons name={step.icon} size={96} color="#0f6fde" />
        <Text style={{ fontSize: 30, fontWeight: "700", color: "#111827", textAlign: "center" }}>{step.title[language]}</Text>
        <Text style={{ fontSize: 20, lineHeight: 30, color: "#374151", textAlign: "center" }}>{step.body[language]}</Text>
        <Text style={{ fontSize: 16, color: "#4b5563" }}>
          {i + 1} / {STEPS.length}
        </Text>
      </View>
      <View style={{ paddingHorizontal: 24, gap: 12 }}>
        <BigButton label={last ? t("common.getStarted") : t("common.next")} onPress={last ? finish : () => setI(i + 1)} />
        {!last ? (
          <Pressable onPress={finish} accessibilityRole="button" style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 18, fontWeight: "600", color: "#0c5bb8" }}>{t("common.skip")}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
