import { ListSkeleton } from "@/components/ListSkeleton";
import { EmptyState, ErrorBanner } from "@/components/StatusViews";
import { BigButton, Card } from "@/components/ui";
import { usePrefs } from "@/context/PreferencesContext";
import { receiptText, shareText, statementText } from "@/utils/share";
import { useLoanPayments, useLoans } from "@/hooks/useClientData";
import { getErrorMessage } from "@/services/api";
import type { Loan, Payment } from "@/types/api";
import { formatDate, peso, termUnit } from "@/utils/format";
import { isSafeRouteId } from "@/utils/validation";
import { Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, SectionList, View } from "react-native";
import { Text } from "@/components/AppText";

interface MonthSection {
  title: string;
  total: number;
  data: Payment[];
}

// Payments arrive latest first; keep that order and bucket by calendar month.
function groupByMonth(payments: Payment[]): MonthSection[] {
  const sections: MonthSection[] = [];
  for (const p of payments) {
    const title = formatDate(p.dateAdded, "month");
    let section = sections[sections.length - 1];
    if (!section || section.title !== title) {
      section = { title, total: 0, data: [] };
      sections.push(section);
    }
    section.data.push(p);
    if (!p.mispayment) section.total += p.paymentCollection ?? 0;
  }
  return sections;
}

export default function LoanPaymentsScreen() {
  const params = useLocalSearchParams<{ loanId: string }>();
  // Deep-linkable route param: only pass a well-formed id to the API. The
  // server also checks the loan belongs to the signed-in client.
  const loanId = isSafeRouteId(params.loanId) ? params.loanId : undefined;
  const { data: payments, isLoading, isError, error, refetch, isRefetching } = useLoanPayments(loanId);
  const { data: loans } = useLoans();
  const { t } = usePrefs();
  const loan = loans?.find((l) => l._id === loanId);
  const sections = useMemo(() => groupByMonth(payments ?? []), [payments]);

  return (
    <>
      <Stack.Screen options={{ title: "Payment History" }} />

      {isLoading ? (
        <ListSkeleton />
      ) : isError ? (
        <ErrorBanner message={getErrorMessage(error)} onRetry={() => refetch()} />
      ) : (
        <SectionList
          className="flex-1 bg-gray-50"
          contentContainerStyle={{ padding: 16, gap: 10 }}
          sections={sections}
          keyExtractor={(item) => item._id}
          onRefresh={refetch}
          refreshing={isRefetching}
          stickySectionHeadersEnabled={false}
          contentInsetAdjustmentBehavior="automatic"
          ListHeaderComponent={
            loan ? (
              <Card className="mb-4">
                <Text className="text-gray-900 text-xl font-bold">Loan cycle {loan.loanCycle ?? "—"}</Text>
                <View className="flex-row justify-between mt-3">
                  <View>
                    <Text className="text-gray-600 text-base">Balance left</Text>
                    <Text className="text-gray-900 text-2xl font-bold">{peso(loan.loanBalance)}</Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-gray-600 text-base">{t("pay.made")}</Text>
                    <Text className="text-gray-900 text-2xl font-bold">
                      {loan.noOfPayments ?? 0}
                      {loan.loanTerms ? ` of ${loan.loanTerms}` : ""}
                    </Text>
                    <Text className="text-gray-600 text-base">{termUnit(loan.occurence)}</Text>
                  </View>
                </View>
                <View className="flex-row justify-between mt-3 pt-3 border-t border-gray-100">
                  <Text className="text-gray-700 text-base">{t("pay.missedCount", { n: loan.mispayment ?? 0 })}</Text>
                  <Text className="text-gray-700 text-base">{t("pay.lateCount", { n: loan.noPastDue ?? 0 })}</Text>
                </View>
                {(payments?.length ?? 0) > 0 ? (
                  <View className="mt-4">
                    <BigButton variant="secondary" icon="share-outline" label={t("pay.shareStatement")} onPress={() => void shareText(statementText(payments ?? [], loan))} />
                  </View>
                ) : null}
              </Card>
            ) : undefined
          }
          ListEmptyComponent={<EmptyState message={t("pay.empty")} />}
          renderSectionHeader={({ section }) => (
            <View className="flex-row justify-between items-end pt-4 pb-1 px-1">
              <Text className="text-gray-900 text-lg font-bold">{section.title}</Text>
              <Text className="text-gray-700 text-base">{t("pay.paidMonth", { a: peso(section.total) })}</Text>
            </View>
          )}
          renderItem={({ item }) => <PaymentRow payment={item} loan={loan} />}
        />
      )}
    </>
  );
}

function PaymentRow({ payment, loan }: { payment: Payment; loan?: Loan }) {
  const { t } = usePrefs();
  const saved = payment.mcbuCol ?? 0;
  return (
    <View className="bg-white rounded-2xl p-4 shadow-sm">
      <View className="flex-row justify-between items-center">
        <View className="flex-1 pr-3">
          <Text className="text-gray-900 text-lg font-semibold">{formatDate(payment.dateAdded, "weekday")}</Text>
          {!!payment.mispayment && <Text className="text-red-700 text-base font-semibold">{t("pay.missed")}</Text>}
          {!!payment.latePayment && !payment.mispayment && (
            <Text className="text-amber-800 text-base font-semibold">{t("pay.late")}</Text>
          )}
          {!!payment.fullPayment && <Text className="text-green-800 text-base font-semibold">{t("pay.fullyPaid")}</Text>}
          {!!payment.remarks?.label && <Text className="text-gray-700 text-base">{payment.remarks.label}</Text>}
        </View>
        <Text className="text-gray-900 text-xl font-bold">{peso(payment.paymentCollection)}</Text>
      </View>

      <Pressable
        onPress={() => void shareText(receiptText(payment, loan))}
        accessibilityRole="button"
        className="min-h-[48px] flex-row items-center gap-2 mt-2"
      >
        <Ionicons name="share-outline" size={22} color="#0c5bb8" />
        <Text className="text-brand-700 text-base font-semibold">{t("pay.share")}</Text>
      </Pressable>

      {(saved > 0 || payment.loanBalance != null) && (
        <View className="flex-row justify-between mt-3 pt-3 border-t border-gray-100">
          {saved > 0 ? <Text className="text-gray-700 text-base">{t("pay.saved", { a: peso(saved) })}</Text> : <View />}
          {payment.loanBalance != null && (
            <Text className="text-gray-700 text-base">{t("pay.balanceAfter", { a: peso(payment.loanBalance) })}</Text>
          )}
        </View>
      )}
    </View>
  );
}
