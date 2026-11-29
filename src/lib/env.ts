import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required").optional(),
  MONGODB_DB_NAME: z.string().min(1).default("smart_restaurants"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
}).superRefine((value, context) => {
  if (value.NODE_ENV === "production" && !value.MONGODB_URI) {
    context.addIssue({
      code: "custom",
      path: ["MONGODB_URI"],
      message: "MONGODB_URI is required in production.",
    });
  }
});

export function getEnv() {
  return envSchema.parse({
    NODE_ENV: process.env.NODE_ENV,
    MONGODB_URI: process.env.MONGODB_URI,
    MONGODB_DB_NAME: process.env.MONGODB_DB_NAME,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });
}
