export function isConfiguredPlatformAdmin(email: string, configuredEmails = process.env.PLATFORM_ADMIN_EMAILS ?? "") {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return false;
  return configuredEmails.split(",").some((entry) => entry.trim().toLowerCase() === normalizedEmail);
}
