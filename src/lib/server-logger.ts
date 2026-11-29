type SafeLogContext = {
  route?: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
};

const SAFE_EVENT_PATTERN = /^[a-z][a-z0-9_.-]{0,63}$/;
const SAFE_ROUTE_PATTERN = /^\/[a-zA-Z0-9_/:.[\]-]{1,160}$/;

function safeLabel(value: string | undefined, pattern: RegExp, fallback: string) {
  return value && pattern.test(value) ? value : fallback;
}

function getErrorType(error: unknown): string {
  if (!(error instanceof Error)) return "UnknownError";
  const name = error.constructor.name;
  return /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(name) ? name : "UnknownError";
}

/**
 * Emits structured server diagnostics without serializing error messages,
 * stacks, request bodies, credentials, connection strings, or user data.
 */
export function logServerError(event: string, error: unknown, context: SafeLogContext = {}) {
  const record = {
    level: "error",
    event: safeLabel(event, SAFE_EVENT_PATTERN, "server_error"),
    errorType: getErrorType(error),
    ...(context.route ? { route: safeLabel(context.route, SAFE_ROUTE_PATTERN, "unknown") } : {}),
    ...(context.method ? { method: context.method } : {}),
  };

  console.error(JSON.stringify(record));
}
