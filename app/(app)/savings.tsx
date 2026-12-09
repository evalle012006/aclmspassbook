import { ListSkeleton } from "@/components/ListSkeleton";
import { ErrorBanner } from "@/components/StatusViews";
import { Card, InfoTip, Pill, ProgressBar } from "@/components/ui";
import { getSavingsLoan, useClientProfile, useLoans, useSavingsRules, useWithdrawals } from "@/hooks/useClientData";
import { getErrorMessage } from "@/services/api";
import { formatDate, peso } from "@/utils/format";
import type { Withdrawal } from "@/types/api";
import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";

export default function SavingsScreen() {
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
        <Text className="text-gray-600 text-base">My Savings (MCBU)</Text>
        <Text className="text-gray-900 text-4xl font-bold mt-1">{peso(mcbu)}</Text>
        <InfoTip term="mcbu" />

        <View className="mt-4 pt-4 border-t border-gray-100 gap-3">
          <Text className="text-gray-900 text-lg font-semibold">Can I withdraw?</Text>
          {rules && minRetain > 0 ? (
            <>
              <ProgressBar value={(mcbu / minRetain) * 100} color={mcbu > minRetain ? "#16a34a" : "#d97706"} />
              {mcbu > minRetain ? (
                <Text className="text-gray-800 text-base leading-6">
                  Yes. You must keep at least {peso(minRetain)} in savings, so you can withdraw up to{" "}
                  <Text className="font-bold">{peso(available)}</Text>.
                </Text>
              ) : (
                <Text className="text-gray-800 text-base leading-6">
                  Not yet. Your savings must be more than {peso(minRetain)} before you can withdraw.
                </Text>
              )}
            </>
          ) : rules ? (
            <Text className="text-gray-800 text-base leading-6">There is no minimum balance you need to keep.</Text>
          ) : (
            <Text className="text-gray-800 text-base leading-6">
              You can withdraw your savings once they are above the minimum balance.
            </Text>
          )}
          <Text className="text-gray-700 text-base leading-6">
            When you close your account, you can withdraw all of your savings.
          </Text>
          <Text className="text-gray-700 text-base leading-6">To withdraw, please tell your Loan Officer.</Text>
        </View>
      </Card>

      {csf > 0 && (
        <Card>
          <Text className="text-gray-600 text-base">Group Leader Savings (CSF)</Text>
          <Text className="text-gray-900 text-3xl font-bold mt-1">{peso(csf)}</Text>
          <InfoTip term="csf" />
        </Card>
      )}

      <View className="gap-3">
        <Text className="text-gray-900 text-xl font-bold px-1">Withdrawal history</Text>
        {withdrawalsQ.isLoading ? (
          <ListSkeleton rows={2} />
        ) : withdrawalsQ.isError ? (
          <ErrorBanner message={getErrorMessage(withdrawalsQ.error)} onRetry={() => withdrawalsQ.refetch()} />
        ) : !withdrawalsQ.data?.length ? (
          <Card>
            <Text className="text-gray-700 text-base">You have no withdrawals yet.</Text>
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
  const amount = (withdrawal.mcbu_withdrawal_amount ?? 0) + (withdrawal.csf_withdrawal_amount ?? 0);
  const status = withdrawal.status?.toLowerCase();
  const tone = status === "approved" ? "good" : status === "rejected" ? "bad" : "warn";
  const label = status === "approved" ? "Approved" : status === "rejected" ? "Not approved" : "Waiting for approval";
  const decisionDate = status === "approved" ? withdrawal.approved_date : status === "rejected" ? withdrawal.rejected_date : undefined;

  return (
    <Card>
      <View className="flex-row justify-between items-start gap-3">
        <Text className="text-gray-900 text-2xl font-bold">{peso(amount)}</Text>
        <Pill label={label} tone={tone} />
      </View>
      <Text className="text-gray-700 text-base mt-2">Requested {formatDate(withdrawal.inserted_date)}</Text>
      {!!decisionDate && (
        <Text className="text-gray-700 text-base">
          {status === "approved" ? "Approved" : "Decided"} {formatDate(decisionDate)}
        </Text>
      )}
      {!!withdrawal.reason && <Text className="text-gray-700 text-base mt-1">Reason: {withdrawal.reason}</Text>}
    </Card>
  );
}
