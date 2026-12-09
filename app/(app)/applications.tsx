import { ListSkeleton } from "@/components/ListSkeleton";
import { EmptyState, ErrorBanner } from "@/components/StatusViews";
import { Card, InfoTip } from "@/components/ui";
import { useLafApplications } from "@/hooks/useClientData";
import { getErrorMessage } from "@/services/api";
import type { CiInvestigation, LafApplication } from "@/types/api";
import { formatDate, peso } from "@/utils/format";
import { Ionicons } from "@expo/vector-icons";
import { FlatList, View } from "react-native";
import { Text } from "@/components/AppText";

type StepState = "done" | "current" | "waiting" | "bad";

function decisionOf(inv?: CiInvestigation): "approved" | "declined" | null {
  const d = inv?.decision?.toLowerCase();
  if (!d) return null;
  if (d.includes("declin") || d.includes("reject") || d.includes("den")) return "declined";
  if (d.includes("approv")) return "approved";
  return null;
}

export default function ApplicationsScreen() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useLafApplications();
  const applications = data?.applications ?? [];
  const investigations = data?.investigations ?? [];

  if (isLoading) return <ListSkeleton />;
  if (isError) return <ErrorBanner message={getErrorMessage(error)} onRetry={() => refetch()} />;
  if (!applications.length) return <EmptyState message="You haven't submitted a loan application yet." />;

  return (
    <FlatList
      className="flex-1 bg-gray-50"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: 16, gap: 16 }}
      data={applications}
      keyExtractor={(item) => item._id}
      onRefresh={refetch}
      refreshing={isRefetching}
      renderItem={({ item }) => (
        <ApplicationCard
          application={item}
          investigation={investigations.find((ci) => ci.tempApplicationId === item._id)}
        />
      )}
    />
  );
}

function ApplicationCard({ application, investigation }: { application: LafApplication; investigation?: CiInvestigation }) {
  const decision = decisionOf(investigation);
  const reviewState: StepState = decision ? "done" : investigation ? "current" : "waiting";
  const decisionState: StepState = decision === "declined" ? "bad" : decision === "approved" ? "done" : "waiting";

  const next =
    decision === "approved"
      ? "Your application was approved. Your Loan Officer will tell you the next steps."
      : decision === "declined"
      ? "Your application was not approved. Please talk to your Loan Officer or Branch Manager if you have questions."
      : investigation
      ? "Our officer is reviewing your application. They may visit or call you."
      : "We received your application. An officer will contact you to review it.";

  return (
    <Card>
      <Text className="text-gray-900 text-xl font-bold">Loan application</Text>
      {application.loanAmount != null && (
        <Text className="text-gray-900 text-3xl font-bold mt-1">{peso(application.loanAmount)}</Text>
      )}
      {!!application.loanPurpose && <Text className="text-gray-700 text-base mt-1">For: {application.loanPurpose}</Text>}

      <View className="mt-5 gap-4">
        <Step state="done" title="Application submitted" detail={application.submittedAt ? formatDate(application.submittedAt) : undefined} />
        <Step
          state={reviewState}
          title="Review and interview"
          detail={investigation?.investigatedAt ? formatDate(investigation.investigatedAt) : undefined}
        />
        <Step
          state={decisionState}
          title={decision === "approved" ? "Approved" : decision === "declined" ? "Not approved" : "Decision"}
          detail={decision === "declined" ? investigation?.declineReason : undefined}
          last
        />
      </View>

      <View className="mt-5 p-4 rounded-2xl bg-brand-50">
        <Text className="text-gray-900 text-base leading-6">{next}</Text>
      </View>

      <View className="mt-2">
        <InfoTip term="ci" />
      </View>

      {!!investigation?.ciReferenceCode && (
        <Text className="text-gray-600 text-sm mt-1">Reference: {investigation.ciReferenceCode}</Text>
      )}
    </Card>
  );
}

function Step({ state, title, detail, last }: { state: StepState; title: string; detail?: string; last?: boolean }) {
  const icon =
    state === "done" ? "checkmark-circle" : state === "bad" ? "close-circle" : state === "current" ? "time" : "ellipse-outline";
  const color = state === "done" ? "#16a34a" : state === "bad" ? "#dc2626" : state === "current" ? "#d97706" : "#9ca3af";
  return (
    <View className="flex-row gap-3">
      <View className="items-center">
        <Ionicons name={icon} size={30} color={color} />
        {!last && <View className="w-0.5 flex-1 bg-gray-200 mt-1" />}
      </View>
      <View className="flex-1 pb-2">
        <Text className={`text-lg ${state === "waiting" ? "text-gray-600" : "text-gray-900 font-semibold"}`}>{title}</Text>
        {!!detail && <Text className="text-gray-700 text-base">{detail}</Text>}
        {state === "current" && <Text className="text-amber-800 text-base font-medium">In progress</Text>}
      </View>
    </View>
  );
}
