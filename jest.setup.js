/* global jest */
// Shared mocks for the native modules the security tests touch. Each test
// can still override these with jest.mock / mockImplementation.

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: {
      version: "1.0.1",
      extra: {
        apiBaseUrl: "https://lmsv2.ambercashph.com/api/mobile",
        webAppOrigin: "https://lmsv2.ambercashph.com",
      },
    },
  },
}));

// In-memory stand-in for Keychain / EncryptedSharedPreferences.
jest.mock("expo-secure-store", () => {
  const store = new Map();
  return {
    __store: store,
    setItemAsync: jest.fn(async (k, v) => {
      store.set(k, String(v));
    }),
    getItemAsync: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    deleteItemAsync: jest.fn(async (k) => {
      store.delete(k);
    }),
  };
});

jest.mock("expo-local-authentication", () => ({
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  authenticateAsync: jest.fn(async () => ({ success: false, error: "user_cancel" })),
}));

jest.mock("@expo/vector-icons", () => ({
  Ionicons: () => null,
}));
