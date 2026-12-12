import {
  clampInstallments,
  isSafeExternalUrl,
  isSafeRouteId,
  isValidBirthdate,
  isValidIdentifier,
  isValidLastName,
  isValidOtp,
  MAX_COLLECTION_AMOUNT,
  MAX_INSTALLMENTS_PER_SUBMISSION,
  normalizePhMobile,
  parseAmount,
  validateNewPassword,
} from "@/utils/validation";
import { showDebugOtp } from "@/utils/debug";
import { safeUpdateUrl } from "@/components/VersionGate";

describe("phone number validation", () => {
  it.each([
    ["09171234567", "09171234567"],
    ["0917 123 4567", "09171234567"],
    ["0917-123-4567", "09171234567"],
    ["9171234567", "09171234567"],
    ["639171234567", "09171234567"],
    ["+639171234567", "09171234567"],
  ])("accepts %s", (input, expected) => {
    expect(normalizePhMobile(input)).toBe(expected);
  });

  it.each([
    "",
    "   ",
    "0917123456", // too short
    "091712345678", // too long
    "08171234567", // not a mobile prefix
    "0917abc4567",
    "09171234567; DROP TABLE clients",
    "09171234567' OR '1'='1",
    "<script>alert(1)</script>",
    "+1 917 123 4567",
    "0917١٢٣٤٥٦٧", // non-ASCII digits
    "++639171234567",
  ])("rejects %p", (input) => {
    expect(normalizePhMobile(input)).toBeNull();
  });

  it("rejects non-string input", () => {
    expect(normalizePhMobile(undefined as unknown as string)).toBeNull();
    expect(normalizePhMobile(9171234567 as unknown as string)).toBeNull();
  });
});

describe("OTP validation", () => {
  it("accepts exactly six digits", () => {
    expect(isValidOtp("012345")).toBe(true);
  });
  it.each(["", "12345", "1234567", "12345a", " 123456", "123 456", "１２３４５６", "000000\n"])(
    "rejects %p",
    (code) => {
      expect(isValidOtp(code)).toBe(false);
    },
  );
});

describe("login identifier validation", () => {
  it.each(["09171234567", "0111-2222-3333", "N01-23-456789", "CRN 0111 2222"])("accepts %p", (v) => {
    expect(isValidIdentifier(v)).toBe(true);
  });
  it.each(["", "   ", "a".repeat(65), "x' OR 1=1 --", '{"$ne":null}', "<img src=x>", "id\u0000null", "line\nbreak"])(
    "rejects %p",
    (v) => {
      expect(isValidIdentifier(v)).toBe(false);
    },
  );
});

describe("last name validation", () => {
  it.each(["Dela Cruz", "O'Neil", "Sto. Niño", "Santos-Reyes"])("accepts %p", (v) => {
    expect(isValidLastName(v)).toBe(true);
  });
  it.each(["", " ", "123", "<b>x</b>", "Robert'); DROP TABLE--", "-Santos", "x".repeat(81)])("rejects %p", (v) => {
    expect(isValidLastName(v)).toBe(false);
  });
});

describe("birthdate validation", () => {
  const now = new Date("2026-12-12T00:00:00Z");
  it("accepts a real past date", () => {
    expect(isValidBirthdate("1990-05-20", now)).toBe(true);
    expect(isValidBirthdate("2000-02-29", now)).toBe(true); // leap day
  });
  it.each([
    "1990-5-20",
    "20-05-1990",
    "1990/05/20",
    "1990-02-30", // not a real date
    "2001-02-29", // not a leap year
    "1990-13-01",
    "2030-01-01", // future
    "1850-01-01", // implausible
    "1990-05-20T00:00:00Z",
    "' OR 1=1",
    "",
  ])("rejects %p", (v) => {
    expect(isValidBirthdate(v, now)).toBe(false);
  });
});

describe("new password policy", () => {
  const ok = { newPassword: "Mabuhay!2026", confirmPassword: "Mabuhay!2026" };

  it("accepts a reasonable password", () => {
    expect(validateNewPassword(ok)).toBeNull();
  });

  it("rejects passwords shorter than 8 characters (server only requires 6)", () => {
    expect(validateNewPassword({ newPassword: "abc123", confirmPassword: "abc123" })).toMatch(/at least 8/);
  });

  it("rejects passwords that bcrypt would silently truncate (> 72 bytes)", () => {
    const long = "a1".repeat(37); // 74 bytes
    expect(validateNewPassword({ newPassword: long, confirmPassword: long })).toMatch(/too long/);
    const emoji = "😀".repeat(19); // 76 bytes, only 19 code points
    expect(validateNewPassword({ newPassword: emoji, confirmPassword: emoji })).toMatch(/too long/);
  });

  it("rejects a repeated single character", () => {
    expect(validateNewPassword({ newPassword: "aaaaaaaa", confirmPassword: "aaaaaaaa" })).toMatch(/repeated/);
  });

  it("rejects common passwords regardless of case", () => {
    expect(validateNewPassword({ newPassword: "PASSWORD123", confirmPassword: "PASSWORD123" })).toMatch(/easy to guess/);
  });

  it("rejects a password containing the login identifier", () => {
    expect(
      validateNewPassword({ newPassword: "x09171234567", confirmPassword: "x09171234567", identifier: "09171234567" }),
    ).toMatch(/phone number or ID/);
  });

  it("rejects reusing the current/temporary password", () => {
    expect(validateNewPassword({ ...ok, currentPassword: ok.newPassword })).toMatch(/different/);
  });

  it("rejects mismatched confirmation", () => {
    expect(validateNewPassword({ newPassword: ok.newPassword, confirmPassword: "Mabuhay!2025" })).toMatch(/match/);
  });

  it("rejects leading/trailing whitespace", () => {
    expect(validateNewPassword({ newPassword: " Mabuhay!2026", confirmPassword: " Mabuhay!2026" })).toMatch(/space/);
  });
});

describe("route id validation (deep-link params)", () => {
  it("accepts opaque ids", () => {
    expect(isSafeRouteId("65f1a2b3c4d5e6f7a8b9c0d1")).toBe(true);
    expect(isSafeRouteId("c7a1e0f2-1b2c-4d5e-8f90-123456789abc")).toBe(true);
  });
  it.each([undefined, null, "", "../clients/me", "1;rm -rf", "a b", "%2e%2e", "x".repeat(65), ["a"], 42])(
    "rejects %p",
    (v) => {
      expect(isSafeRouteId(v)).toBe(false);
    },
  );
});

describe("external URL allow-list (update link)", () => {
  it.each([
    "https://play.google.com/store/apps/details?id=com.xdonie11.aclmsclientapp",
    "https://apps.apple.com/ph/app/id123",
  ])("allows store link %p", (url) => {
    expect(isSafeExternalUrl(url)).toBe(true);
  });

  it.each([
    "http://play.google.com/store/apps", // not TLS
    "javascript:alert(document.cookie)",
    "intent://scan/#Intent;scheme=zxing;end",
    "file:///data/data/com.xdonie11.aclmsclientapp/",
    "tel:+639171234567",
    "aclmsclientapp://home",
    "https://play.google.com.evil.example/store", // lookalike host
    "https://evil.example/play.google.com",
    "https://user:pass@play.google.com/store", // credentials in URL
    "https://play.google.com@evil.example/",
    "not a url",
    "",
    `https://play.google.com/${"a".repeat(3000)}`,
  ])("blocks %p", (url) => {
    expect(isSafeExternalUrl(url)).toBe(false);
  });

  it("blocks non-string values", () => {
    expect(isSafeExternalUrl(undefined)).toBe(false);
    expect(isSafeExternalUrl({ href: "https://play.google.com" })).toBe(false);
  });

  it("VersionGate only keeps safe update URLs from the API, plus our own web origin", () => {
    expect(safeUpdateUrl("https://lmsv2.ambercashph.com/download")).toBe("https://lmsv2.ambercashph.com/download");
    expect(safeUpdateUrl("https://evil.example/apk")).toBeNull();
    expect(safeUpdateUrl("javascript:alert(1)")).toBeNull();
    expect(safeUpdateUrl(null)).toBeNull();
  });
});

describe("collection amounts", () => {
  it("parses whole peso amounts", () => {
    expect(parseAmount("")).toBe(0);
    expect(parseAmount("250")).toBe(250);
    expect(parseAmount(String(MAX_COLLECTION_AMOUNT))).toBe(MAX_COLLECTION_AMOUNT);
  });
  it.each(["-1", "1.5", "1e5", "0x10", "Infinity", "NaN", "12abc", " 1 2", String(MAX_COLLECTION_AMOUNT + 1), "9".repeat(20)])(
    "rejects %p",
    (v) => {
      expect(parseAmount(v)).toBeNull();
    },
  );
  it("clamps the installment stepper", () => {
    expect(clampInstallments(0)).toBe(1);
    expect(clampInstallments(-5)).toBe(1);
    expect(clampInstallments(NaN)).toBe(1);
    expect(clampInstallments(Infinity)).toBe(1);
    expect(clampInstallments(MAX_INSTALLMENTS_PER_SUBMISSION + 10)).toBe(MAX_INSTALLMENTS_PER_SUBMISSION);
  });
});

describe("debug OTP display", () => {
  it("never shows the server's debug code in a release build", () => {
    expect(showDebugOtp("123456", false)).toBe(false);
  });
  it("shows it in development only when it is a well-formed code", () => {
    expect(showDebugOtp("123456", true)).toBe(true);
    expect(showDebugOtp("<b>1</b>", true)).toBe(false);
    expect(showDebugOtp(undefined, true)).toBe(false);
    expect(showDebugOtp(123456, true)).toBe(false);
  });
});
