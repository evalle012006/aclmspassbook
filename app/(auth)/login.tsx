import { ErrorBanner } from "@/components/StatusViews";
import { useAuth } from "@/context/AuthContext";
import { getErrorMessage } from "@/services/api";
import { loginWithPassword } from "@/services/auth-service";
import { getLastIdentifier, setLastIdentifier } from "@/services/auth-storage";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";

// Password is the ONLY login method right now — SMS OTP is not being
// enabled for the foreseeable future, so there's no functional fallback to
// offer here. Every client's password is set/reset by staff in person (see
// MobileAccessIconPopover.js on the staff side) — there is no self-service
// "forgot password" flow for the same reason OTP isn't viable: neither
// email nor SMS exists as a way to verify a reset request.
//
// The OTP screens ((auth)/verify-otp.tsx, disambiguate.tsx, setup-password.tsx)
// and their backend endpoints are left in place, not deleted — if SMS is
// ever turned on, restoring the dual-mode flow is a matter of bringing back
// the mode-switching logic this file used to have (see git history), not
// rebuilding anything from scratch.
export default function LoginScreen() {
  const { signIn } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  // Saves typing for clients who log in often — the last ID/number used on
  // this phone is remembered (the password never is).
  useEffect(() => {
    getLastIdentifier().then((last) => {
      if (last) setIdentifier((current) => current || last);
    });
  }, []);

  async function handleLogin() {
    setError(null);
    setLockedMessage(null);

    if (!identifier.trim() || !password) {
      setError("Enter your ID/phone number and password.");
      return;
    }

    setIsLoggingIn(true);
    try {
      const result = await loginWithPassword({ identifier: identifier.trim(), password });

      if (result.success && result.token && result.refreshToken && result.clientId) {
        await signIn(result.token, result.refreshToken, result.clientId);
        await setLastIdentifier(identifier.trim());

        // A staff-generated password (activation or reset) must be changed
        // before any normal app access — see login-password.js. This is
        // not skippable, unlike the biometric-setup prompt that follows it.
        if (result.mustChangePassword) {
          router.replace("/(auth)/force-change-password");
        } else {
          router.replace("/(app)/home");
        }
        return;
      }

      if (result.code === "PASSWORD_LOCKED" || result.code === "PASSWORD_LOGIN_DISABLED") {
        setLockedMessage(result.message ?? "Please visit your branch for assistance.");
        return;
      }

      setError(result.message ?? "Incorrect ID/phone number or password.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoggingIn(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-white"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }} keyboardShouldPersistTaps="handled">
        <View className="px-6 py-8">
          <View className="items-center mb-8">
            <Image
              source={require("../../assets/images/logo.png")}
              style={{ width: 112, height: 112 }}
              resizeMode="contain"
            />
          </View>

          <Text className="text-3xl font-bold text-gray-900 mb-2">Welcome back</Text>
          <Text className="text-gray-700 text-lg mb-8 leading-7">Log in with your phone number or ID, and your password.</Text>

          <Text className="text-base font-semibold text-gray-800 mb-2">Phone number or Government ID</Text>
          <TextInput
            value={identifier}
            onChangeText={setIdentifier}
            placeholder="09XX XXX XXXX or ID number"
            placeholderTextColor="#6b7280"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            className="border-2 border-gray-300 rounded-2xl px-4 py-4 text-lg text-gray-900 mb-5"
          />

          <Text className="text-base font-semibold text-gray-800 mb-2">Password</Text>
          <View className="flex-row items-center border-2 border-gray-300 rounded-2xl mb-2">
            <TextInput
              ref={passwordRef}
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor="#6b7280"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={handleLogin}
              className="flex-1 px-4 py-4 text-lg text-gray-900"
            />
            <Pressable
              onPress={() => setShowPassword((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              className="px-4 min-h-[52px] items-center justify-center"
            >
              <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={26} color="#374151" />
            </Pressable>
          </View>

          {error && <ErrorBanner message={error} />}
          {lockedMessage && (
            <View className="mt-3 p-4 rounded-2xl bg-amber-50 border border-warning">
              <Text className="text-amber-900 text-base leading-6">{lockedMessage}</Text>
            </View>
          )}

          <Pressable
            onPress={handleLogin}
            disabled={isLoggingIn}
            accessibilityRole="button"
            className="bg-brand-500 rounded-2xl min-h-[60px] items-center justify-center mt-6 disabled:opacity-60"
          >
            {isLoggingIn ? <ActivityIndicator color="white" /> : <Text className="text-white font-semibold text-xl">Log in</Text>}
          </Pressable>

          <Text className="text-gray-700 text-base text-center mt-8 leading-6">
            New client, or don't have a password yet?{"\n"}Please visit your branch to activate mobile access.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
