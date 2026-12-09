import { ListSkeleton } from "@/components/ListSkeleton";
import { EmptyState, ErrorBanner } from "@/components/StatusViews";
import { Card } from "@/components/ui";
import { useLoanPayments, useLoans } from "@/hooks/useClientData";
import { getErrorMessage } from "@/services/api";
import type { Payment } from "@/types/api";
import { formatDate, peso, termUnit } from "@/utils/format";
import { Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { SectionList, Text, View } from "react-native";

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
  const { loanId } = useLocalSearchParams<{ loanId: string }>();
  const { data: payments, isLoading, isError, error, refetch, isRefetching } = useLoanPayments(loanId);
  const { data: loans } = useLoans();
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
                    <Text className="text-gray-600 text-base">Payments made</Text>
                    <Text className="text-gray-900 text-2xl font-bold">
                      {loan.noOfPayments ?? 0}
                      {loan.loanTerms ? ` of ${loan.loanTerms}` : ""}
                    </Text>
                    <Text className="text-gray-600 text-base">{termUnit(loan.occurence)}</Text>
                  </View>
                </View>
                <View className="flex-row justify-between mt-3 pt-3 border-t border-gray-100">
                  <Text className="text-gray-700 text-base">Missed payments: {loan.mispayment ?? 0}</Text>
                  <Text className="text-gray-700 text-base">Times late: {loan.noPastDue ?? 0}</Text>
                </View>
              </Card>
            ) : null
          }
          ListEmptyComponent={<EmptyState message="No payments have been recorded for this loan yet." />}
          renderSectionHeader={({ section }) => (
            <View className="flex-row justify-between items-end pt-4 pb-1 px-1">
              <Text className="text-gray-900 text-lg font-bold">{section.title}</Text>
              <Text className="text-gray-700 text-base">Paid: {peso(section.total)}</Text>
            </View>
          )}
          renderItem={({ item }) => <PaymentRow payment={item} />}
        />
      )}
    </>
  );
}

function PaymentRow({ payment }: { payment: Payment }) {
  const saved = payment.mcbuCol ?? 0;
  return (
    <View className="bg-white rounded-2xl p-4 shadow-sm">
      <View className="flex-row justify-between items-center">
        <View className="flex-1 pr-3">
          <Text className="text-gray-900 text-lg font-semibold">{formatDate(payment.dateAdded, "weekday")}</Text>
          {payment.mispayment && <Text className="text-red-700 text-base font-semibold">Missed payment</Text>}
          {payment.latePayment && !payment.mispayment && (
            <Text className="text-amber-800 text-base font-semibold">Late payment</Text>
          )}
          {payment.fullPayment && <Text className="text-green-800 text-base font-semibold">Loan fully paid</Text>}
          {payment.remarks?.label && <Text className="text-gray-700 text-base">{payment.remarks.label}</Text>}
        </View>
        <Text className="text-gray-900 text-xl font-bold">{peso(payment.paymentCollection)}</Text>
      </View>

      {(saved > 0 || payment.loanBalance != null) && (
        <View className="flex-row justify-between mt-3 pt-3 border-t border-gray-100">
          {saved > 0 ? <Text className="text-gray-700 text-base">Saved: {peso(saved)}</Text> : <View />}
          {payment.loanBalance != null && (
            <Text className="text-gray-700 text-base">Balance after: {peso(payment.loanBalance)}</Text>
          )}
        </View>
      )}
    </View>
  );
}
