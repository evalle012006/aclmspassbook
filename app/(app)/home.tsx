import { ListSkeleton } from "@/components/ListSkeleton";
import { ErrorBanner } from "@/components/StatusViews";
import { BigButton, Card, Pill, ProgressBar } from "@/components/ui";
import {
  getCurrentLoan,
  getPaymentRecord,
  getSavingsLoan,
  useClientPhotoUrl,
  useClientProfile,
  useLoanPayments,
  useLoans,
} from "@/hooks/useClientData";
import { getErrorMessage } from "@/services/api";
import { formatDate, isSameLocalDay, paymentLabel, peso, termUnit } from "@/utils/format";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function timeOfDayGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { data: profile, isLoading, isError, error, refetch } = useClientProfile();
  const { data: photoUrl } = useClientPhotoUrl();
  const { data: loans, refetch: refetchLoans } = useLoans();
  const [refreshing, setRefreshing] = useState(false);

  // "Current" means still open — active or pending — never just the first
  // record returned, which could be a loan closed years ago.
  const currentLoan = getCurrentLoan(loans);
  // Savings follow the client between loans, so they come from the latest
  // non-offset loan even when nothing is active.
  const savingsLoan = getSavingsLoan(loans);
  const { data: payments, refetch: refetchPayments } = useLoanPayments(currentLoan?._id);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([refetch(), refetchLoans(), currentLoan ? refetchPayments() : Promise.resolve()]);
    setRefreshing(false);
  }

  if (isLoading) return <ListSkeleton rows={3} />;
  if (isError) return <ErrorBanner message={getErrorMessage(error)} onRetry={() => refetch()} />;

  const firstName = profile?.firstName ?? profile?.fullName?.split(" ")[0] ?? "";
  const initials = profile?.fullName
    ?.split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const isGroupLeader = !!profile?.groupLeader;
  const record = getPaymentRecord(currentLoan);
  const terms = currentLoan?.loanTerms ?? 0;
  const progress = terms > 0 ? ((currentLoan?.noOfPayments ?? 0) / terms) * 100 : 0;
  const unit = termUnit(currentLoan?.occurence);

  // Payments are listed latest first. A payment counts for "today" only when
  // money was actually collected and it is not flagged as a missed payment.
  const now = new Date();
  const todaysPayment = payments?.find(
    (p) => !p.mispayment && (p.paymentCollection ?? 0) > 0 && isSameLocalDay(new Date(p.dateAdded), now)
  );
  const lastPayment = payments?.find((p) => !p.mispayment && (p.paymentCollection ?? 0) > 0);
  const isDaily = currentLoan?.occurence !== "weekly";

  const savingsTotal = (savingsLoan?.mcbu ?? 0) + (isGroupLeader ? savingsLoan?.csf ?? 0 : 0);

  const go = (href: string) => () => router.push(href as Href);

  return (
    <ScrollView
      className="flex-1 bg-gray-50"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View className="bg-brand-500 px-6 pb-12 rounded-b-3xl" style={{ paddingTop: insets.top + 16 }}>
        <View className="flex-row items-center gap-4">
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={{ width: 64, height: 64, borderRadius: 32 }} />
          ) : (
            <View className="w-16 h-16 rounded-full bg-white/20 items-center justify-center">
              <Text className="text-white text-xl font-semibold">{initials}</Text>
            </View>
          )}
          <View className="flex-1">
            <Text className="text-white text-base">{timeOfDayGreeting()},</Text>
            <Text className="text-white text-2xl font-bold" numberOfLines={1}>
              {firstName}
            </Text>
            {!!profile?.branchName && (
              <Text className="text-white text-base opacity-90" numberOfLines={1}>
                {profile.branchName}
                {isGroupLeader ? " · Group Leader" : ""}
              </Text>
            )}
          </View>
        </View>
      </View>

      <View className="px-4 -mt-8 gap-4 pb-8">
        {currentLoan ? (
          <Card>
            <Text className="text-gray-600 text-base">{isDaily ? "Today's payment" : "Your weekly payment"}</Text>
            <Text className="text-gray-900 text-4xl font-bold mt-1">{peso(currentLoan.activeLoan)}</Text>
            <View className="mt-3">
              {isDaily ? (
                todaysPayment ? (
                  <Pill label="Paid today ✓" tone="good" />
                ) : (
                  <Pill label="No payment recorded yet today" tone="neutral" />
                )
              ) : lastPayment ? (
                <Text className="text-gray-700 text-base">Last payment: {formatDate(lastPayment.dateAdded, "weekday")}</Text>
              ) : null}
            </View>
            {!!currentLoan.pastDue && (
              <View className="mt-4 p-4 rounded-2xl bg-red-50">
                <Text className="text-red-800 text-base font-semibold">
                  Past due: {peso(currentLoan.pastDue)}
                </Text>
                <Text className="text-red-800 text-base mt-1">Please talk to your Loan Officer.</Text>
              </View>
            )}
          </Card>
        ) : (
          <Card>
            <Text className="text-gray-900 text-xl font-bold">No active loan</Text>
            <Text className="text-gray-700 text-base mt-2 leading-6">
              You don't have a loan right now. Your savings are still safe and shown below.
            </Text>
          </Card>
        )}

        {currentLoan && (
          <Pressable
            onPress={() => router.push({ pathname: "/(app)/loans/[loanId]/payments", params: { loanId: currentLoan._id } })}
            accessibilityRole="button"
            accessibilityLabel="My loan. Tap to see payment history"
          >
            <Card>
              <View className="flex-row justify-between items-center">
                <Text className="text-gray-900 text-xl font-bold">My Loan</Text>
                <Ionicons name="chevron-forward" size={24} color="#6b7280" />
              </View>

              <Text className="text-gray-600 text-base mt-3">Balance left</Text>
              <Text className="text-gray-900 text-3xl font-bold">{peso(currentLoan.loanBalance)}</Text>

              {terms > 0 && (
                <View className="mt-4 gap-2">
                  <ProgressBar value={progress} />
                  <Text className="text-gray-800 text-base">
                    {currentLoan.noOfPayments ?? 0} of {terms} {unit} paid
                    {record.missed > 0 ? ` · ${record.missed} missed` : ""}
                  </Text>
                </View>
              )}

              {!!currentLoan.endDate && (
                <Text className="text-gray-600 text-base mt-2">Expected to finish: {formatDate(currentLoan.endDate, "long")}</Text>
              )}

              <Text className="text-brand-600 text-base font-semibold mt-3">See payment history</Text>
            </Card>
          </Pressable>
        )}

        <View className="flex-row gap-3">
          <View className="flex-1">
            <BigButton label="Show my QR" icon="qr-code" onPress={go("/(app)/qr")} />
          </View>
          {currentLoan && (
            <View className="flex-1">
              <BigButton
                label="Payments"
                icon="receipt-outline"
                variant="secondary"
                onPress={() => router.push({ pathname: "/(app)/loans/[loanId]/payments", params: { loanId: currentLoan._id } })}
              />
            </View>
          )}
        </View>

        {savingsLoan && (
          <Pressable onPress={go("/(app)/savings")} accessibilityRole="button" accessibilityLabel="My savings. Tap for details">
            <Card>
              <View className="flex-row items-center gap-4">
                <View className="w-14 h-14 rounded-full bg-brand-50 items-center justify-center">
                  <Ionicons name="wallet" size={28} color="#0f6fde" />
                </View>
                <View className="flex-1">
                  <Text className="text-gray-600 text-base">My Savings</Text>
                  <Text className="text-gray-900 text-2xl font-bold">{peso(savingsTotal)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color="#6b7280" />
              </View>
            </Card>
          </Pressable>
        )}

        {profile?.delinquent && (
          <Card className="border border-amber-300">
            <Text className="text-gray-900 text-lg font-semibold">Your account needs attention</Text>
            <Text className="text-gray-700 text-base mt-1 leading-6">Please talk to your Loan Officer or Branch Manager.</Text>
          </Card>
        )}
      </View>
    </ScrollView>
  );
}
