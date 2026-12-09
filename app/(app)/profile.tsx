import { ListSkeleton } from "@/components/ListSkeleton";
import { EmptyState, ErrorBanner } from "@/components/StatusViews";
import { BigButton, Card, Pill } from "@/components/ui";
import { useClientPhotoUrl, useClientProfile, useClientPrograms } from "@/hooks/useClientData";
import { getErrorMessage } from "@/services/api";
import { getBiometricPreference, setBiometricPreference } from "@/services/auth-storage";
import { isBiometricAvailable, promptBiometric } from "@/services/biometric-service";
import type { ClientProgram } from "@/types/api";
import { formatDate, maskId } from "@/utils/format";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, Switch, View } from "react-native";
import { Text } from "@/components/AppText";

export default function AccountProfileScreen() {
  const { data: profile, isLoading, isError, error, refetch } = useClientProfile();
  const { data: photoUrl } = useClientPhotoUrl("profile");
  const { data: programs, refetch: refetchPrograms } = useClientPrograms();

  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricEnabled, setBiometricEnabledState] = useState(true);
  // Government ID number and photos stay hidden until the client asks to see
  // them (and passes the phone's biometric check when one is set up), so
  // nothing sensitive is on screen for someone looking over a shoulder.
  const [showId, setShowId] = useState(false);
  const { data: govIdPhotoUrl } = useClientPhotoUrl("governmentId", showId);
  const { data: selfiePhotoUrl } = useClientPhotoUrl("selfieWithId", showId);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    (async () => {
      const [supported, pref] = await Promise.all([isBiometricAvailable(), getBiometricPreference()]);
      setBiometricSupported(supported);
      setBiometricEnabledState(pref);
    })();
  }, []);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([refetch(), refetchPrograms()]);
    setRefreshing(false);
  }

  async function handleToggleBiometric(value: boolean) {
    // Turning the lock ON or OFF both need proof it's the phone's owner —
    // otherwise anyone holding an unlocked phone could just switch it off.
    const success = await promptBiometric(value ? "Confirm to turn on the lock" : "Confirm to turn off the lock");
    if (!success) return; // leave the switch where it was
    setBiometricEnabledState(value);
    await setBiometricPreference(value);
  }

  async function handleRevealId() {
    if (showId) {
      setShowId(false);
      return;
    }
    if (biometricSupported) {
      const ok = await promptBiometric("Confirm to show your ID details");
      if (!ok) return;
    }
    setShowId(true);
  }

  if (isLoading) return <ListSkeleton rows={3} />;
  if (isError) return <ErrorBanner message={getErrorMessage(error)} onRetry={() => refetch()} />;

  const initials = profile?.fullName
    ?.split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const fullAddress =
    [
      profile?.addressStreetNo,
      profile?.addressBarangayDistrict,
      profile?.addressMunicipalityCity,
      profile?.addressProvince,
      profile?.addressZipCode,
    ]
      .filter(Boolean)
      .join(", ") || profile?.address;

  return (
    <ScrollView className="flex-1 bg-gray-50" contentInsetAdjustmentBehavior="automatic" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <View className="items-center pt-8 pb-6 bg-white">
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={{ width: 104, height: 104, borderRadius: 52 }} />
        ) : (
          <View className="bg-brand-50 items-center justify-center" style={{ width: 104, height: 104, borderRadius: 52 }}>
            <Text className="text-brand-700 text-3xl font-semibold">{initials}</Text>
          </View>
        )}
        <Text className="text-gray-900 text-2xl font-bold mt-3 text-center px-4">{profile?.fullName}</Text>
        {!!profile?.groupLeader && (
          <View className="mt-2">
            <Pill label="Group Leader" tone="neutral" />
          </View>
        )}
      </View>

      <View className="px-4 pt-4 gap-4 pb-8">
        <Card className="gap-4">
          <Text className="text-gray-900 text-xl font-bold">My Details</Text>
          <Row label="Contact number" value={profile?.contactNumber} />
          <Row label="Address" value={fullAddress} />
          <Row label="Branch" value={profile?.branchName} />
          <Row label="Group" value={profile?.groupName} />
          <Row label="Member since" value={profile?.dateAdded ? formatDate(profile.dateAdded, "long") : undefined} />
          <View className="gap-1">
            <Text className="text-gray-600 text-base">Account</Text>
            {profile?.delinquent ? (
              <Text className="text-gray-900 text-base font-semibold">Needs attention. Please talk to your Loan Officer.</Text>
            ) : (
              <Pill label="Good standing" tone="good" />
            )}
          </View>
        </Card>

        <Card className="gap-4">
          <Text className="text-gray-900 text-xl font-bold">Security</Text>
          {biometricSupported && (
            <View className="flex-row justify-between items-center pb-4 border-b border-gray-100">
              <View className="flex-1 pr-4">
                <Text className="text-gray-900 text-lg font-semibold">Fingerprint / Face lock</Text>
                <Text className="text-gray-700 text-base mt-1">Ask for your fingerprint or face when you open the app</Text>
              </View>
              <Switch value={biometricEnabled} onValueChange={handleToggleBiometric} />
            </View>
          )}
          <Pressable
            onPress={() => router.push("/(app)/change-password")}
            accessibilityRole="button"
            className="flex-row justify-between items-center min-h-[48px]"
          >
            <Text className="text-gray-900 text-lg font-semibold">Change password</Text>
            <Text className="text-brand-600 text-base font-semibold">Open →</Text>
          </Pressable>
        </Card>

        <Card className="gap-4">
          <Text className="text-gray-900 text-xl font-bold">Government ID</Text>
          {profile?.governmentIdType || profile?.governmentIdNumber ? (
            <>
              <Row label="Type" value={profile?.governmentIdType} capitalize />
              <Row
                label="Number"
                value={showId ? profile?.governmentIdNumber : maskId(profile?.governmentIdNumber)}
              />
              <BigButton
                label={showId ? "Hide ID details" : "Show ID details"}
                icon={showId ? "eye-off-outline" : "eye-outline"}
                variant="secondary"
                onPress={handleRevealId}
              />
              {showId && (!!govIdPhotoUrl || !!selfiePhotoUrl) && (
                <View className="gap-3">
                  {!!govIdPhotoUrl && (
                    <View>
                      <Text className="text-gray-700 text-base mb-1">ID photo</Text>
                      <Image source={{ uri: govIdPhotoUrl }} style={{ width: "100%", height: 180, borderRadius: 12 }} resizeMode="cover" />
                    </View>
                  )}
                  {!!selfiePhotoUrl && (
                    <View>
                      <Text className="text-gray-700 text-base mb-1">Selfie with ID</Text>
                      <Image source={{ uri: selfiePhotoUrl }} style={{ width: "100%", height: 180, borderRadius: 12 }} resizeMode="cover" />
                    </View>
                  )}
                </View>
              )}
            </>
          ) : (
            <Text className="text-gray-700 text-base">No government ID on file.</Text>
          )}
        </Card>

        <Card>
          <Text className="text-gray-900 text-xl font-bold mb-3">Programs</Text>
          {!programs?.length ? (
            <EmptyState message="You are not enrolled in any programs yet." />
          ) : (
            <View className="gap-3">
              {programs.map((p) => (
                <ProgramCard key={p._id} program={p} />
              ))}
            </View>
          )}
        </Card>
      </View>
    </ScrollView>
  );
}

function Row({ label, value, capitalize }: { label: string; value?: string | null; capitalize?: boolean }) {
  if (!value) return null;
  return (
    <View className="gap-1">
      <Text className="text-gray-600 text-base">{label}</Text>
      <Text className={`text-gray-900 text-lg font-medium ${capitalize ? "capitalize" : ""}`}>{value}</Text>
    </View>
  );
}

function ProgramCard({ program }: { program: ClientProgram }) {
  return (
    <View className="flex-row gap-3 border border-gray-200 rounded-2xl p-3">
      {program.pictureUrl ? (
        <Image source={{ uri: program.pictureUrl }} style={{ width: 64, height: 64, borderRadius: 12 }} resizeMode="cover" />
      ) : (
        <View className="w-16 h-16 rounded-xl bg-gray-100" />
      )}
      <View className="flex-1">
        <Text className="text-gray-900 text-lg font-semibold capitalize">{program.program_type}</Text>
        {!!program.scholar_name && <Text className="text-gray-700 text-base">{program.scholar_name}</Text>}
        {!!program.school_name && (
          <Text className="text-gray-700 text-base">
            {program.school_name}
            {program.year_level ? ` · ${program.year_level}` : ""}
          </Text>
        )}
        {!!program.status && <Text className="text-gray-700 text-base capitalize">{program.status}</Text>}
      </View>
    </View>
  );
}
