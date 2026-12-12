import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

// --- expo-router stand-in: Redirect renders its target so tests can assert it.
let mockParams: Record<string, unknown> = {};
jest.mock("expo-router", () => {
  const { Text } = require("react-native");
  const Stack = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  Stack.Screen = () => null;
  return {
    Redirect: ({ href }: { href: string }) => <Text>{`redirect:${href}`}</Text>,
    Stack,
    router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
    useLocalSearchParams: () => mockParams,
  };
});

const mockAuth = {
  isLoading: false,
  isSignedIn: false,
  mustChangePassword: false,
  markPasswordChanged: jest.fn(async () => {}),
  signIn: jest.fn(async () => {}),
  signOut: jest.fn(async () => {}),
};
jest.mock("@/context/AuthContext", () => ({ useAuth: () => mockAuth }));
jest.mock("@/context/PreferencesContext", () => ({ usePrefs: () => ({ textSize: "normal", t: (k: string) => k }) }));
jest.mock("@/components/AppLockGate", () => ({
  AppLockGate: ({ children }: { children: React.ReactNode }) => {
    const { Text } = require("react-native");
    return (
      <>
        <Text>app-content</Text>
        {children}
      </>
    );
  },
}));
jest.mock("@/services/auth-service", () => ({
  verifyOtp: jest.fn(),
  requestOtp: jest.fn(),
  setPassword: jest.fn(),
}));
jest.mock("@/services/auth-storage", () => ({
  getLastIdentifier: jest.fn(async () => "09171234567"),
  setBiometricPreference: jest.fn(async () => {}),
}));
jest.mock("@/services/biometric-service", () => ({
  isBiometricAvailable: jest.fn(async () => false),
  promptBiometric: jest.fn(async () => false),
}));
jest.mock("@/hooks/useClientData", () => ({
  useLoanPayments: jest.fn(() => ({ data: [], isLoading: false, isError: false, refetch: jest.fn(), isRefetching: false })),
  useLoans: jest.fn(() => ({ data: [] })),
}));

import AppLayout from "../../app/(app)/_layout";
import ForceChangePasswordScreen from "../../app/(auth)/force-change-password";
import SetupBiometricScreen from "../../app/(auth)/setup-biometric";
import VerifyOtpScreen from "../../app/(auth)/verify-otp";
import DisambiguateScreen from "../../app/(auth)/disambiguate";
import LoanPaymentsScreen from "../../app/(app)/loans/[loanId]/payments";
import { requestOtp, setPassword, verifyOtp } from "@/services/auth-service";
import { useLoanPayments } from "@/hooks/useClientData";

const g = globalThis as unknown as { __DEV__: boolean };
const originalDev = g.__DEV__;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  Object.assign(mockAuth, { isLoading: false, isSignedIn: false, mustChangePassword: false });
  g.__DEV__ = originalDev;
});
afterAll(() => {
  g.__DEV__ = originalDev;
});

describe("(app) layout guard", () => {
  it("redirects a signed-out user (e.g. a deep link to aclmsclientapp://profile) to login", async () => {
    await render(<AppLayout />);
    expect(screen.getByText("redirect:/(auth)/login")).toBeTruthy();
    expect(screen.queryByText("app-content")).toBeNull();
  });

  it("forces the password change before any app screen when the temp-password flag is set", async () => {
    Object.assign(mockAuth, { isSignedIn: true, mustChangePassword: true });
    await render(<AppLayout />);
    expect(screen.getByText("redirect:/(auth)/force-change-password")).toBeTruthy();
    expect(screen.queryByText("app-content")).toBeNull();
  });

  it("lets a normal signed-in user through", async () => {
    Object.assign(mockAuth, { isSignedIn: true });
    await render(<AppLayout />);
    expect(screen.getByText("app-content")).toBeTruthy();
    expect(screen.queryByText(/redirect:/)).toBeNull();
  });
});

describe("auth-group screens that need a session", () => {
  it("force-change-password redirects to login when signed out", async () => {
    await render(<ForceChangePasswordScreen />);
    expect(screen.getByText("redirect:/(auth)/login")).toBeTruthy();
  });

  it("setup-biometric redirects to login when signed out", async () => {
    await render(<SetupBiometricScreen />);
    expect(screen.getByText("redirect:/(auth)/login")).toBeTruthy();
  });

  it("force-change-password rejects a weak password without calling the API", async () => {
    Object.assign(mockAuth, { isSignedIn: true, mustChangePassword: true });
    await render(<ForceChangePasswordScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("The password you just used to log in"), "Temp-1234");
    await fireEvent.changeText(screen.getByPlaceholderText("At least 8 characters"), "123456");
    await fireEvent.changeText(screen.getByPlaceholderText("Re-enter new password"), "123456");
    await fireEvent.press(screen.getByText("Continue"));
    expect(await screen.findByText(/at least 8/)).toBeTruthy();
    expect(setPassword).not.toHaveBeenCalled();
    expect(mockAuth.markPasswordChanged).not.toHaveBeenCalled();
  });

  it("force-change-password keeps the flag when the server rejects the change", async () => {
    Object.assign(mockAuth, { isSignedIn: true, mustChangePassword: true });
    (setPassword as jest.Mock).mockResolvedValue({ success: false, message: "Current password is incorrect." });
    await render(<ForceChangePasswordScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("The password you just used to log in"), "wrong-temp");
    await fireEvent.changeText(screen.getByPlaceholderText("At least 8 characters"), "Mabuhay!2026");
    await fireEvent.changeText(screen.getByPlaceholderText("Re-enter new password"), "Mabuhay!2026");
    await fireEvent.press(screen.getByText("Continue"));
    expect(await screen.findByText("Current password is incorrect.")).toBeTruthy();
    expect(mockAuth.markPasswordChanged).not.toHaveBeenCalled();
  });

  it("force-change-password clears the flag only after the server accepts the change", async () => {
    Object.assign(mockAuth, { isSignedIn: true, mustChangePassword: true });
    (setPassword as jest.Mock).mockResolvedValue({ success: true });
    await render(<ForceChangePasswordScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("The password you just used to log in"), "Temp-1234");
    await fireEvent.changeText(screen.getByPlaceholderText("At least 8 characters"), "Mabuhay!2026");
    await fireEvent.changeText(screen.getByPlaceholderText("Re-enter new password"), "Mabuhay!2026");
    await fireEvent.press(screen.getByText("Continue"));
    await waitFor(() => expect(mockAuth.markPasswordChanged).toHaveBeenCalledTimes(1));
    expect(setPassword).toHaveBeenCalledWith({ currentPassword: "Temp-1234", newPassword: "Mabuhay!2026" });
  });
});

describe("OTP screens and deep-link params", () => {
  it("verify-otp sends a tampered/missing phone param back to login", async () => {
    mockParams = { contactNumber: "'; DROP TABLE otp; --", flow: "login" };
    await render(<VerifyOtpScreen />);
    expect(screen.getByText("redirect:/(auth)/login")).toBeTruthy();
  });

  it("verify-otp never shows a server debug code in a release build", async () => {
    g.__DEV__ = false;
    mockParams = { contactNumber: "09171234567", flow: "login", debugCode: "482913" };
    await render(<VerifyOtpScreen />);
    expect(screen.queryByText(/Debug mode/)).toBeNull();
    expect(screen.queryByText("482913")).toBeNull();
  });

  it("verify-otp shows the debug code only in a development build", async () => {
    g.__DEV__ = true;
    mockParams = { contactNumber: "09171234567", flow: "login", debugCode: "482913" };
    await render(<VerifyOtpScreen />);
    expect(screen.getByText(/Debug mode/)).toBeTruthy();
  });

  it("verify-otp strips non-digits from the code and only submits a 6-digit code", async () => {
    (verifyOtp as jest.Mock).mockResolvedValue({ success: false, message: "Incorrect code." });
    mockParams = { contactNumber: "0917 123 4567", flow: "login" };
    await render(<VerifyOtpScreen />);
    const input = screen.getByPlaceholderText("000000");
    await fireEvent.changeText(input, "12a3<4>5 6789");
    expect(screen.getByDisplayValue("123456")).toBeTruthy();
    await fireEvent.press(screen.getByText("Verify"));
    await waitFor(() => expect(verifyOtp).toHaveBeenCalledWith({ contactNumber: "09171234567", code: "123456" }));
  });

  it("verify-otp does not log in on a 'success' response that lacks tokens", async () => {
    (verifyOtp as jest.Mock).mockResolvedValue({ success: true, clientId: "c1" });
    mockParams = { contactNumber: "09171234567", flow: "login" };
    await render(<VerifyOtpScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("000000"), "123456");
    await fireEvent.press(screen.getByText("Verify"));
    await waitFor(() => expect(verifyOtp).toHaveBeenCalled());
    expect(mockAuth.signIn).not.toHaveBeenCalled();
  });

  it("verify-otp carries the server's forced-password-change flag into the session", async () => {
    (verifyOtp as jest.Mock).mockResolvedValue({ success: true, token: "a", refreshToken: "r", clientId: "c1", mustChangePassword: true });
    mockParams = { contactNumber: "09171234567", flow: "login" };
    await render(<VerifyOtpScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("000000"), "123456");
    await fireEvent.press(screen.getByText("Verify"));
    await waitFor(() => expect(mockAuth.signIn).toHaveBeenCalledWith("a", "r", "c1", { mustChangePassword: true }));
  });

  it("verify-otp shows the lockout screen after too many wrong codes", async () => {
    (verifyOtp as jest.Mock).mockResolvedValue({ success: false, code: "ACCOUNT_LOCKED" });
    mockParams = { contactNumber: "09171234567", flow: "login" };
    await render(<VerifyOtpScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("000000"), "000000");
    await fireEvent.press(screen.getByText("Verify"));
    expect(await screen.findByText("Account locked")).toBeTruthy();
    expect(mockAuth.signIn).not.toHaveBeenCalled();
  });

  it("disambiguate rejects an invalid birthdate and name without calling the API", async () => {
    mockParams = { contactNumber: "09171234567" };
    await render(<DisambiguateScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("1990-05-20"), "1990-02-30");
    // the last-name field is the only one still empty
    await fireEvent.changeText(screen.getAllByDisplayValue("")[0], "<script>");
    await fireEvent.press(screen.getByText("Continue"));
    expect(await screen.findByText("Enter your last name as it appears on file.")).toBeTruthy();
    expect(requestOtp).not.toHaveBeenCalled();
  });

  it("disambiguate rejects an impossible birthdate even with a valid name", async () => {
    mockParams = { contactNumber: "09171234567" };
    await render(<DisambiguateScreen />);
    await fireEvent.changeText(screen.getByPlaceholderText("1990-05-20"), "1990-02-30");
    await fireEvent.changeText(screen.getAllByDisplayValue("")[0], "Dela Cruz");
    await fireEvent.press(screen.getByText("Continue"));
    expect(await screen.findByText(/YYYY-MM-DD, for example/)).toBeTruthy();
    expect(requestOtp).not.toHaveBeenCalled();
  });

  it("disambiguate sends a tampered phone param back to login", async () => {
    mockParams = { contactNumber: ["09171234567", "09999999999"] };
    await render(<DisambiguateScreen />);
    expect(screen.getByText("redirect:/(auth)/login")).toBeTruthy();
  });
});

describe("loan payments deep link", () => {
  it.each(["../clients/me", "1 OR 1=1", "x".repeat(100)])("does not send a malformed loanId (%p) to the API", async (loanId) => {
    mockParams = { loanId };
    await render(<LoanPaymentsScreen />);
    expect(useLoanPayments).toHaveBeenCalledWith(undefined);
  });

  it("passes a well-formed loanId through (ownership is enforced server-side)", async () => {
    mockParams = { loanId: "65f1a2b3c4d5e6f7a8b9c0d1" };
    await render(<LoanPaymentsScreen />);
    expect(useLoanPayments).toHaveBeenCalledWith("65f1a2b3c4d5e6f7a8b9c0d1");
  });
});
