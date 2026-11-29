import { afterEach, describe, expect, it, vi } from "vitest";
import { decryptPaymentSecret, encryptPaymentSecret } from "@/lib/payment-crypto";

describe("payment credential encryption", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("encrypts and decrypts merchant credentials with AES-256-GCM", () => {
    vi.stubEnv("PAYMENT_ENCRYPTION_KEY", "a".repeat(64));
    const encrypted = encryptPaymentSecret("merchant-secret");
    expect(encrypted).not.toContain("merchant-secret");
    expect(decryptPaymentSecret(encrypted)).toBe("merchant-secret");
  });

  it("rejects a modified ciphertext", () => {
    vi.stubEnv("PAYMENT_ENCRYPTION_KEY", "b".repeat(64));
    const encrypted = encryptPaymentSecret("secret-value");
    const [iv, tag, data] = encrypted.split(".");
    const replacement = (data[0] === "0" ? "1" : "0") + data.slice(1);
    expect(() => decryptPaymentSecret([iv, tag, replacement].join("."))).toThrow();
  });

  it("requires a 32-byte hexadecimal key", () => {
    vi.stubEnv("PAYMENT_ENCRYPTION_KEY", "too-short");
    expect(() => encryptPaymentSecret("secret")).toThrow(/32-byte hexadecimal/);
  });
});
