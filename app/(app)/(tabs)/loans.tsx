import { ListSkeleton } from "@/components/ListSkeleton";
import { EmptyState, ErrorBanner } from "@/components/StatusViews";
import { Card, Pill, ProgressBar } from "@/components/ui";
import { getTransferDate, useLoans } from "@/hooks/useClientData";
import { getErrorMessage } from "@/services/api";
import type { Loan } from "@/types/api";
import { formatDate, loanStatusLabel, paymentLabel, peso, termUnit } from "@/utils/format";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { FlatList, Pressable, View } from "react-native";
import { Text } from "@/components/AppText";
import type { StringKey } from "@/utils/i18n";
import { usePrefs } from "@/context/PreferencesContext";

export default function LoansScreen() {
  const { t } = usePrefs();
  const { data: loans, isLoading, isError, error, refetch, isRefetching } = useLoans();

  if (isLoading) return <ListSkeleton />;
  if (isError) return <ErrorBanner message={getErrorMessage(error)} onRetry={() => refetch()} />;
  if (!loans?.length) return <EmptyState message={t("loans.empty")} />;

  return (
    <FlatList
      className="flex-1 bg-gray-50"
      contentContainerStyle={{ padding: 16, gap: 16 }}
      data={loans}
      keyExtractor={(item) => item._id}
      onRefresh={refetch}
      refreshing={isRefetching}
      // Backend already sorts active-first, most-recently-modified, highest
      // loanCycle — this list renders in that order as-is.
      renderItem={({ item }) => <LoanCard loan={item} />}
    />
  );
}

const KNOWN_STATUS = ["active", "pending", "completed", "closed"];
function statusLabel(status: string | undefined, t: ReturnType<typeof usePrefs>["t"]) {
  const k = (status ?? "").toLowerCase();
  return KNOWN_STATUS.includes(k) ? t(`status.${k}` as StringKey) : loanStatusLabel(status);
}

function LoanCard({ loan }: { loan: Loan }) {
  const { t } = usePrefs();
  // 'closed' means the loan was closed early via an offset — a different
  // event from a loan that finished its normal term ('completed').
  // loanRelease (not amountRelease) and remarks apply to that case.
  const isClosed = loan.status === "closed";
  const isActive = loan.status === "active";
  const terms = loan.loanTerms ?? 0;
  const progress = terms > 0 ? ((loan.noOfPayments ?? 0) / terms) * 100 : 0;
  const transferDate = getTransferDate(loan);

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/(app)/loans/[loanId]/payments", params: { loanId: loan._id } })}
      accessibilityRole="button"
      accessibilityLabel={`Loan cycle ${loan.loanCycle ?? ""}, ${loanStatusLabel(loan.status)}. Tap for payment history`}
    >
      <Card>
        <View className="flex-row justify-between items-center">
          <View className="flex-1 pr-3">
            <Text className="text-gray-900 text-xl font-bold">{t("loans.cycle", { n: loan.loanCycle ?? "—" })}</Text>
            {!!loan.dateGranted && <Text className="text-gray-600 text-base">{t("loans.started", { d: formatDate(loan.dateGranted) })}</Text>}
          </View>
          <Pill label={statusLabel(loan.status, t)} tone={isActive ? "good" : loan.status === "completed" ? "neutral" : "warn"} />
        </View>

        {!!loan.transferId && (
          <Text className="text-gray-600 text-base mt-2">
            {transferDate ? t("loans.transferredOn", { d: formatDate(transferDate) }) : t("loans.transferred")}
          </Text>
        )}

        {isClosed ? (
          <View className="mt-4 gap-1">
            <Text className="text-gray-600 text-base">{t("loans.amountReleased")}</Text>
            <Text className="text-gray-900 text-2xl font-bold">{peso(loan.loanRelease)}</Text>
            {!!loan.remarks?.label && <Text className="text-gray-700 text-base mt-2">{t("loans.reason", { r: loan.remarks.label ?? "" })}</Text>}
          </View>
        ) : (
          <View className="mt-4 gap-3">
            <View className="flex-row justify-between">
              <View>
                <Text className="text-gray-600 text-base">{t("home.balanceLeft")}</Text>
                <Text className="text-gray-900 text-2xl font-bold">{peso(loan.loanBalance)}</Text>
              </View>
              <View className="items-end">
                <Text className="text-gray-600 text-base">{loan.occurence === "weekly" ? t("loans.weeklyPayment") : t("loans.dailyPayment")}</Text>
                <Text className="text-gray-900 text-2xl font-bold">{peso(loan.activeLoan)}</Text>
              </View>
            </View>

            {terms > 0 && (
              <View className="gap-2">
                <ProgressBar value={progress} />
                <Text className="text-gray-800 text-base">
                  {t("home.paidOf", { n: loan.noOfPayments ?? 0, t: terms, u: loan.occurence === "weekly" ? t("unit.weeks") : t("unit.days") })}
                </Text>
              </View>
            )}

            {!!loan.pastDue && (
              <Text className="text-red-700 text-base font-semibold">{t("home.pastDue", { a: peso(loan.pastDue) })}</Text>
            )}
          </View>
        )}

        <View className="flex-row items-center justify-end mt-3">
          <Text className="text-brand-600 text-base font-semibold mr-1">{t("loans.seePayments")}</Text>
          <Ionicons name="chevron-forward" size={20} color="#0c5bb8" />
        </View>
      </Card>
    </Pressable>
  );
}
