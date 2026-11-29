import { afterEach, describe, expect, it } from "vitest";
import { getEnv } from "@/lib/env";

const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  MONGODB_URI: process.env.MONGODB_URI,
  MONGODB_DB_NAME: process.env.MONGODB_DB_NAME,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
};

afterEach(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("environment validation", () => {
  it("requires a MongoDB URI in production", () => {
    process.env.NODE_ENV = "production";
    delete process.env.MONGODB_URI;
    expect(() => getEnv()).toThrow(/MONGODB_URI is required in production/);
  });

  it("accepts a configured production database", () => {
    process.env.NODE_ENV = "production";
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/smart_restaurants";
    expect(getEnv().MONGODB_URI).toBe(process.env.MONGODB_URI);
  });

  it("uses safe local defaults outside production", () => {
    process.env.NODE_ENV = "test";
    delete process.env.MONGODB_URI;
    delete process.env.MONGODB_DB_NAME;
    expect(getEnv()).toMatchObject({
      NODE_ENV: "test",
      MONGODB_DB_NAME: "smart_restaurants",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    });
  });

  it("rejects an invalid public application URL", () => {
    process.env.NODE_ENV = "test";
    process.env.NEXT_PUBLIC_APP_URL = "not-a-url";
    expect(() => getEnv()).toThrow();
  });
});
