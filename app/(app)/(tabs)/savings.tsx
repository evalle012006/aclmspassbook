import { ListSkeleton } from "@/components/ListSkeleton";
import { ErrorBanner } from "@/components/StatusViews";
import { Card, InfoTip, Pill, ProgressBar } from "@/components/ui";
import { getSavingsLoan, useClientProfile, useLoans, useSavingsRules, useWithdrawals } from "@/hooks/useClientData";
import { getErrorMessage } from "@/services/api";
import { formatDate, peso } from "@/utils/format";
import type { Withdrawal } from "@/types/api";
import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/AppText";
import { usePrefs } from "@/context/PreferencesContext";

export default function SavingsScreen() {
  const { t } = usePrefs();
  const profileQ = useClientProfile();
  const loansQ = useLoans();
  const rulesQ = useSavingsRules();
  const withdrawalsQ = useWithdrawals();
  const [refreshing, setRefreshing] = useState(false);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([profileQ.refetch(), loansQ.refetch(), rulesQ.refetch(), withdrawalsQ.refetch()]);
    setRefreshing(false);
  }

  if (profileQ.isLoading || loansQ.isLoading) return <ListSkeleton rows={3} />;
  if (profileQ.isError) return <ErrorBanner message={getErrorMessage(profileQ.error)} onRetry={() => profileQ.refetch()} />;
  if (loansQ.isError) return <ErrorBanner message={getErrorMessage(loansQ.error)} onRetry={() => loansQ.refetch()} />;

  const isGroupLeader = !!profileQ.data?.groupLeader;
  const savingsLoan = getSavingsLoan(loansQ.data);
  const mcbu = savingsLoan?.mcbu ?? 0;
  // CSF is being switched off branch by branch and group by group, so it is
  // only shown while a group leader still has a balance.
  const csf = isGroupLeader ? savingsLoan?.csf ?? 0 : 0;
  const rules = rulesQ.data;
  const minRetain = rules?.minRetain ?? 0;
  const available = Math.max(0, mcbu - minRetain);

  return (
    <ScrollView
      className="flex-1 bg-gray-50"
      contentContainerStyle={{ padding: 16, gap: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Card>
        <Text className="text-gray-600 text-base">{t("sav.title")}</Text>
        <Text className="text-gray-900 text-4xl font-bold mt-1">{peso(mcbu)}</Text>
        <InfoTip term="mcbu" />

        <View className="mt-4 pt-4 border-t border-gray-100 gap-3">
          <Text className="text-gray-900 text-lg font-semibold">{t("sav.canWithdraw")}</Text>
          {rules && minRetain > 0 ? (
            <>
              <ProgressBar value={(mcbu / minRetain) * 100} color={mcbu > minRetain ? "#16a34a" : "#d97706"} />
              {mcbu > minRetain ? (
                <Text className="text-gray-800 text-base leading-6">
                  {t("sav.yes", { min: peso(minRetain), max: peso(available) })}
                </Text>
              ) : (
                <Text className="text-gray-800 text-base leading-6">
                  {t("sav.notYet", { min: peso(minRetain) })}
                </Text>
              )}
            </>
          ) : rules ? (
            <Text className="text-gray-800 text-base leading-6">{t("sav.noMin")}</Text>
          ) : (
            <Text className="text-gray-800 text-base leading-6">
              {t("sav.generic")}
            </Text>
          )}
          <Text className="text-gray-700 text-base leading-6">
            {t("sav.close")}
          </Text>
          <Text className="text-gray-700 text-base leading-6">{t("sav.tellLO")}</Text>
        </View>
      </Card>

      {csf > 0 && (
        <Card>
          <Text className="text-gray-600 text-base">{t("sav.csf")}</Text>
          <Text className="text-gray-900 text-3xl font-bold mt-1">{peso(csf)}</Text>
          <InfoTip term="csf" />
        </Card>
      )}

      <View className="gap-3">
        <Text className="text-gray-900 text-xl font-bold px-1">{t("sav.history")}</Text>
        {withdrawalsQ.isLoading ? (
          <ListSkeleton rows={2} />
        ) : withdrawalsQ.isError ? (
          <ErrorBanner message={getErrorMessage(withdrawalsQ.error)} onRetry={() => withdrawalsQ.refetch()} />
        ) : !withdrawalsQ.data?.length ? (
          <Card>
            <Text className="text-gray-700 text-base">{t("sav.none")}</Text>
          </Card>
        ) : (
          withdrawalsQ.data.map((w) => <WithdrawalCard key={w._id} withdrawal={w} />)
        )}
      </View>
      <View className="h-4" />
    </ScrollView>
  );
}

function WithdrawalCard({ withdrawal }: { withdrawal: Withdrawal }) {
  const { t } = usePrefs();
  const amount = (withdrawal.mcbu_withdrawal_amount ?? 0) + (withdrawal.csf_withdrawal_amount ?? 0);
  const status = withdrawal.status?.toLowerCase();
  const tone = status === "approved" ? "good" : status === "rejected" ? "bad" : "warn";
  const label = status === "approved" ? t("sav.approved") : status === "rejected" ? t("sav.notApproved") : t("sav.waiting");
  const decisionDate = status === "approved" ? withdrawal.approved_date : status === "rejected" ? withdrawal.rejected_date : undefined;

  return (
    <Card>
      <View className="flex-row justify-between items-start gap-3">
        <Text className="text-gray-900 text-2xl font-bold">{peso(amount)}</Text>
        <Pill label={label} tone={tone} />
      </View>
      <Text className="text-gray-700 text-base mt-2">{t("sav.requested", { d: formatDate(withdrawal.inserted_date) })}</Text>
      {!!decisionDate && (
        <Text className="text-gray-700 text-base">
          {status === "approved" ? t("sav.approvedOn", { d: formatDate(decisionDate) }) : t("sav.decidedOn", { d: formatDate(decisionDate) })}
        </Text>
      )}
      {!!withdrawal.reason && <Text className="text-gray-700 text-base mt-1">{t("loans.reason", { r: withdrawal.reason ?? "" })}</Text>}
    </Card>
  );
}
