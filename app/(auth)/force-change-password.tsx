import { ErrorBanner } from "@/components/StatusViews";
import { getErrorMessage } from "@/services/api";
import { setPassword as setPasswordRequest } from "@/services/auth-service";
import { useAuth } from "@/context/AuthContext";
import { getLastIdentifier } from "@/services/auth-storage";
import { validateNewPassword } from "@/utils/validation";
import { Redirect, Stack, router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { Text } from "@/components/AppText";

// Reached only from login.tsx when the backend reports mustChangePassword —
// meaning the client is still using a password staff generated for them
// (activation or a reset). No back button, no skip: staff and possibly
// others present at the branch know that password, so it can't remain in
// use past this first login.
export default function ForceChangePasswordScreen() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [identifier, setIdentifier] = useState<string | null>(null);
  const { isSignedIn, isLoading, markPasswordChanged, signOut } = useAuth();

  useEffect(() => {
    getLastIdentifier().then(setIdentifier).catch(() => {});
  }, []);

  async function handleSubmit() {
    setError(null);

    if (!currentPassword) {
      setError("Enter the temporary password you just used to log in.");
      return;
    }
    const problem = validateNewPassword({ newPassword, confirmPassword, currentPassword, identifier });
    if (problem) {
      setError(problem);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await setPasswordRequest({ currentPassword, newPassword });

      if (result.success) {
        await markPasswordChanged();
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        router.replace("/(auth)/setup-biometric");
        return;
      }

      setError(result.message ?? "Failed to update password.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  // Only meaningful inside a signed-in session; a deep link here while
  // signed out goes to login instead of showing a form that can't work.
  if (!isLoading && !isSignedIn) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <View className="flex-1 bg-white px-6 pt-6">
      <Stack.Screen
        options={{
          title: "Set Your Password",
          headerBackVisible: false,
          gestureEnabled: false, // no iOS swipe-back either
        }}
      />

      <Text className="text-gray-500 mb-6">
        You're using a temporary password your branch gave you. Set your own password to continue.
      </Text>

      <Text className="text-base font-semibold text-gray-800 mb-2">Temporary password</Text>
      <TextInput
        value={currentPassword}
        onChangeText={setCurrentPassword}
        placeholder="The password you just used to log in"
        secureTextEntry
        className="border border-gray-300 rounded-2xl px-4 py-4 text-lg text-gray-900 mb-4"
      />

      <Text className="text-base font-semibold text-gray-800 mb-2">New password</Text>
      <TextInput
        value={newPassword}
        onChangeText={setNewPassword}
        placeholder="At least 8 characters"
        secureTextEntry
        className="border border-gray-300 rounded-2xl px-4 py-4 text-lg text-gray-900 mb-4"
      />

      <Text className="text-base font-semibold text-gray-800 mb-2">Confirm new password</Text>
      <TextInput
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="Re-enter new password"
        secureTextEntry
        className="border border-gray-300 rounded-2xl px-4 py-4 text-lg text-gray-900 mb-2"
      />

      {error && <ErrorBanner message={error} />}

      <Pressable
        onPress={handleSubmit}
        disabled={isSubmitting}
        className="bg-brand-500 rounded-xl py-4 items-center mt-6 disabled:opacity-60"
      >
        {isSubmitting ? <ActivityIndicator color="white" /> : <Text className="text-white font-semibold text-base">Continue</Text>}
      </Pressable>

      {/* The only way out besides changing the password. */}
      <Pressable onPress={() => signOut()} className="items-center mt-5">
        <Text className="text-gray-600 font-medium">Sign out</Text>
      </Pressable>
    </View>
  );
}