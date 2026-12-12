import { Text } from "@/components/AppText";
import { ListSkeleton } from "@/components/ListSkeleton";
import { EmptyState, ErrorBanner } from "@/components/StatusViews";
import { BigButton, Card, Pill } from "@/components/ui";
import { useClientProfile, useGroupCollection, useSubmitGroupCollection } from "@/hooks/useClientData";
import { getErrorMessage } from "@/services/api";
import type { GroupCollectionData, GroupCollectionMember } from "@/types/api";
import { peso } from "@/utils/format";
import { clampInstallments, MAX_COLLECTION_AMOUNT, MAX_INSTALLMENTS_PER_SUBMISSION, parseAmount } from "@/utils/validation";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, TextInput, View } from "react-native";

// Group leader only. Sends a PENDING collection for a member of the leader's
// own group (or the leader's own row). Nothing is posted here: the loan
// officer / office reviews and merges it. No remarks, no withdrawals.
export default function GroupCollectionScreen() {
  const { data: profile, isLoading: profileLoading } = useClientProfile();
  const isLeader = !!profile?.groupLeader;
  const { data, isLoading, isError, error, refetch, isRefetching } = useGroupCollection(isLeader);

  if (profileLoading || (isLeader && isLoading)) return <ListSkeleton rows={4} />;
  if (!isLeader) return <EmptyState message="This page is only for group leaders." />;
  if (isError) return <ErrorBanner message={getErrorMessage(error)} onRetry={() => refetch()} />;
  if (!data) return null;

  return (
    <ScrollView
      className="flex-1 bg-gray-50"
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); }} />}
      keyboardShouldPersistTaps="handled"
    >
      <Card>
        <Text className="text-gray-900 text-xl font-bold">{data.group.name}</Text>
        <Text className="text-gray-700 text-base mt-1">
          {data.collectionDate} · {data.group.occurence === "weekly" ? `Weekly (${data.group.day ?? ""})` : "Daily"}
        </Text>
        <Text className="text-gray-700 text-base mt-2 leading-6">
          What you send here goes to your loan officer as pending. It is not posted until the office confirms it.
        </Text>
      </Card>

      {!data.dayValidity.allowed && (
        <View className="bg-amber-50 border border-amber-300 rounded-2xl p-4">
          <Text className="text-amber-900 text-base font-semibold">{data.dayValidity.reason}</Text>
        </View>
      )}

      {data.members.length === 0 ? (
        <EmptyState message="No members with an active loan in your group." />
      ) : (
        data.members.map((m) => <MemberCard key={m.clientId} member={m} data={data} />)
      )}
    </ScrollView>
  );
}

function statusOf(m: GroupCollectionMember): { label: string; tone: "good" | "warn" | "neutral" } {
  if (!m.entry) return { label: "Not sent", tone: "neutral" };
  if (m.entry.status === "merged") return { label: "Recorded by office", tone: "good" };
  if (m.entry.submittedByOffice) return { label: "Sent by loan officer", tone: "warn" };
  return { label: "Sent, pending", tone: "warn" };
}

function MemberCard({ member, data }: { member: GroupCollectionMember; data: GroupCollectionData }) {
  const [open, setOpen] = useState(false);
  const status = statusOf(member);
  const canEdit = data.dayValidity.allowed && (!member.entry || member.entry.editable);
  const weekly = data.group.occurence === "weekly";
  const perInstallment = member.activeLoan ?? 0;

  const prior = member.entry?.payload;
  const [installments, setInstallments] = useState(
    prior && perInstallment ? clampInstallments(Math.round(prior.paymentCollection / perInstallment)) : 1,
  );
  const [mcbu, setMcbu] = useState(prior?.mcbuCol ? String(prior.mcbuCol) : "");
  const [csf, setCsf] = useState(prior?.csfCollection ? String(prior.csfCollection) : "");
  const submit = useSubmitGroupCollection();

  const payment = installments * perInstallment;
  const showCsf = member.isLeader && data.csfAllowed;

  function confirmSend() {
    // The server is the authority on amounts; this only stops malformed or
    // absurd values (typo'd extra zeros, a zero due amount) from being sent.
    const mcbuAmount = weekly ? parseAmount(mcbu) : 0;
    const csfAmount = showCsf ? parseAmount(csf) : 0;
    if (!(perInstallment > 0) || !Number.isFinite(payment) || payment <= 0 || payment > MAX_COLLECTION_AMOUNT) {
      Alert.alert("Not sent", "The payment amount isn't valid. Please refresh and try again.");
      return;
    }
    if (mcbuAmount === null || csfAmount === null) {
      Alert.alert("Not sent", `Enter whole peso amounts up to ${peso(MAX_COLLECTION_AMOUNT)}.`);
      return;
    }
    const lines = [`Payment: ${peso(payment)}`];
    if (weekly && mcbuAmount > 0) lines.push(`MCBU: ${peso(mcbuAmount)}`);
    if (showCsf && csfAmount > 0) lines.push(`CSF: ${peso(csfAmount)}`);
    Alert.alert(`Send for ${member.fullName}?`, lines.join("\n"), [
      { text: "Cancel", style: "cancel" },
      {
        text: member.entry ? "Update" : "Send",
        onPress: () =>
          submit.mutate(
            {
              clientId: member.clientId,
              paymentCollection: payment,
              ...(weekly ? { mcbuCol: mcbuAmount } : {}),
              ...(showCsf ? { csfCollection: csfAmount } : {}),
            },
            {
              onSuccess: (r) => {
                if (r.success) {
                  setOpen(false);
                  Alert.alert("Sent", r.message ?? "Collection sent.");
                } else {
                  Alert.alert("Not sent", r.message ?? "Please check the amounts.");
                }
              },
              onError: (e) => Alert.alert("Not sent", getErrorMessage(e)),
            },
          ),
      },
    ]);
  }

  return (
    <Card>
      <Pressable
        onPress={() => canEdit && setOpen((o) => !o)}
        accessibilityRole="button"
        className="flex-row items-center justify-between gap-3 min-h-[56px]"
      >
        <View className="flex-1">
          <Text className="text-gray-900 text-lg font-semibold">
            {member.fullName}
            {member.isLeader ? " (you)" : ""}
          </Text>
          <Text className="text-gray-700 text-base">Daily/weekly due: {peso(member.activeLoan)}</Text>
          {member.entry && <Text className="text-gray-700 text-base">Sent: {peso(member.entry.payload.paymentCollection)}</Text>}
        </View>
        <View className="items-end gap-2">
          <Pill label={status.label} tone={status.tone} />
          {canEdit && <Ionicons name={open ? "chevron-up" : "chevron-down"} size={24} color="#4b5563" />}
        </View>
      </Pressable>

      {open && canEdit && (
        <View className="mt-4 gap-4 border-t border-gray-100 pt-4">
          <View>
            <Text className="text-gray-900 text-base font-semibold mb-2">How many payments?</Text>
            <View className="flex-row items-center gap-4">
              <Stepper icon="remove" onPress={() => setInstallments((n) => Math.max(1, n - 1))} label="Fewer payments" />
              <View className="flex-1 items-center">
                <Text className="text-gray-900 text-2xl font-bold">{peso(payment)}</Text>
                <Text className="text-gray-700 text-base">{installments} × {peso(perInstallment)}</Text>
              </View>
              <Stepper icon="add" onPress={() => setInstallments((n) => clampInstallments(n + 1))} label={`More payments (up to ${MAX_INSTALLMENTS_PER_SUBMISSION})`} />
            </View>
          </View>

          {weekly ? (
            <AmountField label="MCBU (savings)" hint={`Minimum ${peso(data.limits.minMcbuPerInstallment * installments)}`} value={mcbu} onChange={setMcbu} />
          ) : (
            <Text className="text-gray-700 text-base">Savings (MCBU) is added automatically for daily groups.</Text>
          )}

          {showCsf && (
            <AmountField
              label="Your CSF"
              hint={data.limits.minCsfCollection ? `Minimum ${peso(data.limits.minCsfCollection)}. Leave blank for none.` : "Leave blank for none."}
              value={csf}
              onChange={setCsf}
            />
          )}

          <BigButton label={member.entry ? "Update" : "Send to loan officer"} icon="paper-plane" onPress={confirmSend} loading={submit.isPending} />
        </View>
      )}
    </Card>
  );
}

function Stepper({ icon, onPress, label }: { icon: "add" | "remove"; onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="w-14 h-14 rounded-2xl bg-white border-2 border-brand-500 items-center justify-center"
    >
      <Ionicons name={icon} size={28} color="#0c5bb8" />
    </Pressable>
  );
}

function AmountField({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (v: string) => void }) {
  return (
    <View>
      <Text className="text-gray-900 text-base font-semibold mb-1">{label}</Text>
      <TextInput
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9]/g, "").slice(0, 7))}
        keyboardType="number-pad"
        placeholder="0"
        accessibilityLabel={label}
        className="min-h-[56px] rounded-2xl border-2 border-gray-300 bg-white px-4 text-xl text-gray-900"
      />
      {hint ? <Text className="text-gray-600 text-sm mt-1">{hint}</Text> : null}
    </View>
  );
}
