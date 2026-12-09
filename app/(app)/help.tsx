import { Text } from "@/components/AppText";
import { Card } from "@/components/ui";
import { usePrefs } from "@/context/PreferencesContext";
import { FAQ } from "@/utils/faq";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

export default function HelpScreen() {
  const { language, t } = usePrefs();
  const [open, setOpen] = useState<number | null>(0);

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ padding: 16, gap: 12 }} contentInsetAdjustmentBehavior="automatic">
      {FAQ.map((item, i) => {
        const isOpen = open === i;
        return (
          <Card key={i}>
            <Pressable
              onPress={() => setOpen(isOpen ? null : i)}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              className="min-h-[48px] flex-row items-center justify-between gap-3"
            >
              <Text className="flex-1 text-gray-900 text-lg font-semibold">{item.q[language]}</Text>
              <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={24} color="#374151" />
            </Pressable>
            {isOpen ? <Text className="text-gray-700 text-base leading-6 mt-3">{item.a[language]}</Text> : null}
          </Card>
        );
      })}
      <Card>
        <View className="flex-row items-center gap-3 mb-2">
          <Ionicons name="help-buoy" size={28} color="#0f6fde" />
          <Text className="text-gray-900 text-lg font-semibold">{t("more.needHelp")}</Text>
        </View>
        <Text className="text-gray-700 text-base leading-6">{t("more.needHelpBody")}</Text>
      </Card>
    </ScrollView>
  );
}
