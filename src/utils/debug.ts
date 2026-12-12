import { isValidOtp } from "./validation";

// The backend returns the OTP itself in `debugCode` when its
// MOBILE_OTP_DEBUG_LOG flag is on. If that flag were ever left on in
// production, a release build that displayed the code would let anyone sign
// in as any client just by typing their phone number. So the app only ever
// shows it in a development build, whatever the server sends.
export function showDebugOtp(
  code: unknown,
  isDev: boolean = typeof __DEV__ !== "undefined" && __DEV__,
): code is string {
  return isDev && typeof code === "string" && isValidOtp(code);
}
