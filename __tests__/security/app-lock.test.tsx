import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { AppState, Text } from "react-native";

const mockAuth = {
  isSignedIn: true,
  justSignedIn: false,
  consumeJustSignedIn: jest.fn(),
  signOut: jest.fn(async () => {}),
  signIn: jest.fn(async () => {}),
};

jest.mock("@/context/AuthContext", () => ({ useAuth: () => mockAuth }));
jest.mock("@/context/PreferencesContext", () => ({ usePrefs: () => ({ textSize: "normal", t: (k: string) => k }) }));
jest.mock("@/services/biometric-service", () => ({
  isBiometricAvailable: jest.fn(async () => true),
  promptBiometric: jest.fn(async () => false),
}));
jest.mock("@/services/auth-service", () => ({ loginWithPassword: jest.fn() }));
jest.mock("@/services/auth-storage", () => ({
  getBiometricPreference: jest.fn(async () => true),
  getLastIdentifier: jest.fn(async () => "09171234567"),
}));

import { AppLockGate } from "@/components/AppLockGate";
import { isBiometricAvailable, promptBiometric } from "@/services/biometric-service";
import { loginWithPassword } from "@/services/auth-service";
import { getBiometricPreference } from "@/services/auth-storage";

const Secret = () => <Text>Loan balance ₱12,345.00</Text>;

async function renderGate() {
  await render(
    <AppLockGate>
      <Secret />
    </AppLockGate>,
  );
}

let appStateListeners: Array<(s: string) => void> = [];

beforeEach(() => {
  jest.clearAllMocks();
  appStateListeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation(((_: string, cb: (s: string) => void) => {
    appStateListeners.push(cb);
    return { remove: jest.fn() };
  }) as unknown as typeof AppState.addEventListener);
  mockAuth.isSignedIn = true;
  mockAuth.justSignedIn = false;
  (isBiometricAvailable as jest.Mock).mockResolvedValue(true);
  (getBiometricPreference as jest.Mock).mockResolvedValue(true);
  (promptBiometric as jest.Mock).mockResolvedValue(false);
});

describe("app lock on cold start", () => {
  it("never renders signed-in content before the lock decision (no flash of balances)", async () => {
    let release: (v: boolean) => void = () => {};
    (isBiometricAvailable as jest.Mock).mockImplementation(() => new Promise<boolean>((r) => (release = r)));
    await renderGate();
    expect(screen.queryByText(/Loan balance/)).toBeNull();
    expect(screen.getByTestId("app-lock-checking")).toBeTruthy();
    await act(async () => release(true));
    expect(await screen.findByText("AmberCash is locked")).toBeTruthy();
    expect(screen.queryByText(/Loan balance/)).toBeNull();
  });

  it("stays locked when biometric authentication fails or is cancelled", async () => {
    await renderGate();
    await screen.findByText("AmberCash is locked");
    await fireEvent.press(screen.getByText("Unlock"));
    await waitFor(() => expect(promptBiometric).toHaveBeenCalled());
    expect(screen.queryByText(/Loan balance/)).toBeNull();
    expect(screen.getByText("AmberCash is locked")).toBeTruthy();
  });

  it("stays locked when the biometric API throws", async () => {
    (promptBiometric as jest.Mock).mockRejectedValue(new Error("sensor error"));
    await renderGate();
    await screen.findByText("AmberCash is locked");
    await fireEvent.press(screen.getByText("Unlock"));
    await waitFor(() => expect(promptBiometric).toHaveBeenCalled());
    expect(screen.queryByText(/Loan balance/)).toBeNull();
  });

  it("offers the password fallback after 3 failed biometric attempts", async () => {
    await renderGate();
    await screen.findByText("AmberCash is locked");
    for (let i = 0; i < 3; i++) {
      await fireEvent.press(screen.getByText("Unlock"));
      await waitFor(() => expect(promptBiometric).toHaveBeenCalledTimes(i + 1));
    }
    expect(await screen.findByPlaceholderText("Password")).toBeTruthy();
    expect(screen.queryByText(/Loan balance/)).toBeNull();
  });

  it("unlocks on successful biometric authentication", async () => {
    (promptBiometric as jest.Mock).mockResolvedValue(true);
    await renderGate();
    await screen.findByText("AmberCash is locked");
    await fireEvent.press(screen.getByText("Unlock"));
    expect(await screen.findByText(/Loan balance/)).toBeTruthy();
  });

  it("does not lock right after a fresh login", async () => {
    mockAuth.justSignedIn = true;
    await renderGate();
    expect(await screen.findByText(/Loan balance/)).toBeTruthy();
    expect(mockAuth.consumeJustSignedIn).toHaveBeenCalled();
  });

  it("does not lock when the user opted out or the device has no biometrics", async () => {
    (getBiometricPreference as jest.Mock).mockResolvedValue(false);
    await renderGate();
    expect(await screen.findByText(/Loan balance/)).toBeTruthy();
  });

  it("re-locks when the app returns from the background", async () => {
    (promptBiometric as jest.Mock).mockResolvedValue(true);
    await renderGate();
    await screen.findByText("AmberCash is locked");
    await fireEvent.press(screen.getByText("Unlock"));
    await screen.findByText(/Loan balance/);

    // wait out the "biometric sheet caused this transition" suppression window
    await act(async () => {
      await new Promise((r) => setTimeout(r, 3100));
    });
    await act(async () => {
      appStateListeners.forEach((l) => l("background"));
    });
    await act(async () => {
      appStateListeners.forEach((l) => l("active"));
    });
    expect(await screen.findByText("AmberCash is locked")).toBeTruthy();
    expect(screen.queryByText(/Loan balance/)).toBeNull();
  }, 10000);
});

describe("password fallback on the lock screen", () => {
  async function openFallback() {
    await renderGate();
    await screen.findByText("AmberCash is locked");
    await fireEvent.press(screen.getByText("Use password instead"));
  }

  it("rejects empty credentials without calling the API", async () => {
    await openFallback();
    await fireEvent.changeText(screen.getByPlaceholderText("Phone number or Government ID"), "  ");
    await fireEvent.press(screen.getByText("Log In"));
    expect(await screen.findByText("Enter your ID/phone number and password.")).toBeTruthy();
    expect(loginWithPassword).not.toHaveBeenCalled();
  });

  it("stays locked on a wrong password and shows the server's message", async () => {
    (loginWithPassword as jest.Mock).mockResolvedValue({ success: false, code: "INVALID_CREDENTIALS", message: "Incorrect ID/phone number or password. 2 attempts remaining." });
    await openFallback();
    await fireEvent.changeText(screen.getByPlaceholderText("Password"), "wrong");
    await fireEvent.press(screen.getByText("Log In"));
    expect(await screen.findByText(/2 attempts remaining/)).toBeTruthy();
    expect(mockAuth.signIn).not.toHaveBeenCalled();
    expect(screen.queryByText(/Loan balance/)).toBeNull();
  });

  it("stays locked when the response is 'success' but tokens are missing (tampered response)", async () => {
    (loginWithPassword as jest.Mock).mockResolvedValue({ success: true, clientId: "c1" });
    await openFallback();
    await fireEvent.changeText(screen.getByPlaceholderText("Password"), "whatever");
    await fireEvent.press(screen.getByText("Log In"));
    await waitFor(() => expect(loginWithPassword).toHaveBeenCalled());
    expect(mockAuth.signIn).not.toHaveBeenCalled();
    expect(screen.queryByText(/Loan balance/)).toBeNull();
  });

  it("carries the forced-password-change flag into the new session", async () => {
    (loginWithPassword as jest.Mock).mockResolvedValue({
      success: true,
      token: "a",
      refreshToken: "r",
      clientId: "c1",
      mustChangePassword: true,
    });
    await openFallback();
    await fireEvent.changeText(screen.getByPlaceholderText("Password"), "Temp-1234");
    await fireEvent.press(screen.getByText("Log In"));
    await waitFor(() => expect(mockAuth.signIn).toHaveBeenCalledWith("a", "r", "c1", { mustChangePassword: true }));
  });
});
