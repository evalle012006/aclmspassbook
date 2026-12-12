import { ErrorBanner } from "@/components/StatusViews";
import { useAuth } from "@/context/AuthContext";
import { getErrorMessage } from "@/services/api";
import { getAuthConfig, loginWithPassword, requestOtp } from "@/services/auth-service";
import { getLastIdentifier, setLastIdentifier } from "@/services/auth-storage";
import { showDebugOtp } from "@/utils/debug";
import { isValidIdentifier, MAX_IDENTIFIER_LENGTH, normalizePhMobile } from "@/utils/validation";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { Text } from "@/components/AppText";

// Dual-mode login. The server decides which method is on: the LMS setting
// `passwordLoginEnabled` (Settings > Mobile login in the LMS web app), read here
// through GET /auth/config.
//   - ON  -> phone number / government ID + password. Passwords are issued or
//            reset by staff in person (activation and reset in the LMS web app);
//            there is no self-service "forgot password" because neither SMS nor
//            email is available to verify a reset request.
//   - OFF -> phone number + one-time code (OTP): the original flow, using
//            verify-otp.tsx and disambiguate.tsx. With the server's
//            MOBILE_OTP_DEBUG_LOG on, the code is shown on the next screen
//            instead of being sent by SMS (local/testing only).
function PasswordLoginForm() {
  const { signIn } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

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
    if (!isValidIdentifier(identifier)) {
      setError("Enter a valid phone number or government ID number.");
      return;
    }
    if (password.length > 256) {
      setError("Incorrect ID/phone number or password.");
      return;
    }

    setIsLoggingIn(true);
    try {
      const result = await loginWithPassword({ identifier: identifier.trim(), password });

      if (result.success && result.token && result.refreshToken && result.clientId) {
        await signIn(result.token, result.refreshToken, result.clientId, {
          mustChangePassword: result.mustChangePassword === true,
        });
        await setLastIdentifier(identifier.trim());

        // A staff-generated password (activation or reset) must be changed
        // before any normal app access — see login-password.js. This is
        // not skippable, unlike the biometric-setup prompt that follows it.
        if (result.mustChangePassword) {
          router.replace("/(auth)/force-change-password");
        } else {
          router.replace("/(app)/(tabs)/home");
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
            maxLength={MAX_IDENTIFIER_LENGTH}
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

function OtpLoginForm() {
  const [contactNumber, setContactNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  async function handleContinue() {
    setError(null);
    setInfoMessage(null);

    const normalized = normalizePhMobile(contactNumber);
    if (!normalized) {
      setError("Please enter your 11-digit mobile number (09XX XXX XXXX).");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await requestOtp({ contactNumber: normalized });

      if (result.success) {
        router.push({
          pathname: "/(auth)/verify-otp",
          params: { contactNumber: normalized, flow: result.flow ?? "login", ...(showDebugOtp(result.debugCode) && { debugCode: result.debugCode }) },
        });
        return;
      }

      switch (result.code) {
        case "NO_CLIENT_FOUND":
          setInfoMessage("We couldn't find an account for this number. Please visit your branch for help.");
          break;
        case "DISAMBIGUATION_REQUIRED":
          router.push({ pathname: "/(auth)/disambiguate", params: { contactNumber: normalized } });
          break;
        case "STAFF_ACTIVATION_REQUIRED":
          setInfoMessage("We couldn't verify your identity automatically. Please visit your branch to activate mobile access.");
          break;
        case "COOLDOWN_ACTIVE": {
          const mins = Math.ceil((result.retryAfterSeconds ?? 300) / 60);
          setInfoMessage(`A code was already sent recently. Please wait about ${mins} minute${mins === 1 ? "" : "s"} before asking for another.`);
          break;
        }
        default:
          setError(result.message ?? "Something went wrong. Please try again.");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-white">
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }} keyboardShouldPersistTaps="handled">
        <View className="px-6 py-8">
          <View className="items-center mb-8">
            <Image source={require("../../assets/images/logo.png")} style={{ width: 112, height: 112 }} resizeMode="contain" />
          </View>

          <Text className="text-3xl font-bold text-gray-900 mb-2">Welcome</Text>
          <Text className="text-gray-700 text-lg mb-8 leading-7">
            Enter your mobile number. We will send you a 6-digit code.
          </Text>

          <Text className="text-base font-semibold text-gray-800 mb-2">Mobile number</Text>
          <TextInput
            value={contactNumber}
            onChangeText={setContactNumber}
            maxLength={16}
            placeholder="09XX XXX XXXX"
            placeholderTextColor="#6b7280"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="go"
            onSubmitEditing={handleContinue}
            className="border-2 border-gray-300 rounded-2xl px-4 py-4 text-lg text-gray-900 mb-2"
          />

          {error && <ErrorBanner message={error} />}
          {infoMessage && (
            <View className="mt-3 p-4 rounded-2xl bg-amber-50 border border-warning">
              <Text className="text-amber-900 text-base leading-6">{infoMessage}</Text>
            </View>
          )}

          <Pressable
            onPress={handleContinue}
            disabled={isSubmitting}
            accessibilityRole="button"
            className="bg-brand-500 rounded-2xl min-h-[60px] items-center justify-center mt-6 disabled:opacity-60"
          >
            {isSubmitting ? <ActivityIndicator color="white" /> : <Text className="text-white font-semibold text-xl">Send code</Text>}
          </Pressable>

          <Text className="text-gray-700 text-base text-center mt-8 leading-6">
            New client? Please visit your branch to activate mobile access.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default function LoginScreen() {
  // undefined = still asking the server which login method is on.
  const [passwordEnabled, setPasswordEnabled] = useState<boolean | undefined>(undefined);
  const [configError, setConfigError] = useState<string | null>(null);

  async function loadConfig() {
    setConfigError(null);
    try {
      const config = await getAuthConfig();
      setPasswordEnabled(!!config.passwordLoginEnabled);
    } catch (err) {
      setConfigError(getErrorMessage(err));
    }
  }

  useEffect(() => {
    loadConfig();
  }, []);

  if (configError) {
    return (
      <View className="flex-1 bg-white justify-center">
        <ErrorBanner message={configError} onRetry={loadConfig} />
      </View>
    );
  }
  if (passwordEnabled === undefined) {
    return (
      <View className="flex-1 bg-white items-center justify-center">
        <ActivityIndicator size="large" color="#0f6fde" />
      </View>
    );
  }
  return passwordEnabled ? <PasswordLoginForm /> : <OtpLoginForm />;
}
