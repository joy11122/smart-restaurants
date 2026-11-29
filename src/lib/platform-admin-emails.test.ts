import { describe, expect, it } from "vitest";
import { isConfiguredPlatformAdmin } from "./platform-admin-emails";

describe("isConfiguredPlatformAdmin", () => {
  it("matches configured addresses case-insensitively and ignores whitespace", () => {
    expect(isConfiguredPlatformAdmin(" OWNER@example.com ", " owner@example.com, ops@example.com ")).toBe(true);
  });
  it("does not match partial or unconfigured addresses", () => {
    expect(isConfiguredPlatformAdmin("not-owner@example.com", "owner@example.com")).toBe(false);
    expect(isConfiguredPlatformAdmin("owner@example.com.attacker.test", "owner@example.com")).toBe(false);
  });
  it("rejects empty input and empty configuration", () => {
    expect(isConfiguredPlatformAdmin("", "owner@example.com")).toBe(false);
    expect(isConfiguredPlatformAdmin("owner@example.com", "")).toBe(false);
  });
});
