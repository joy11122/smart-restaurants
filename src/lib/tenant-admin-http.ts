export type TenantAdminErrorResponse = {
  error: string;
  status: 400 | 404 | 409;
};

/**
 * Maps known service-level tenant state errors to safe client responses.
 * Unknown errors must be logged and handled as generic server failures.
 */
export function getTenantAdminErrorResponse(error: unknown): TenantAdminErrorResponse | null {
  if (!(error instanceof Error)) return null;

  if (error.message === "Invalid tenant or administrator ID." || error.message === "Invalid tenant ID.") {
    return { error: "Invalid tenant.", status: 400 };
  }

  if (error.message === "Tenant not found.") {
    return { error: "Tenant not found.", status: 404 };
  }

  if (
    error.message === "Tenant not found or cannot be approved in its current state." ||
    error.message === "Tenant not found or is not suspended."
  ) {
    return { error: "This tenant cannot perform that action in its current state.", status: 409 };
  }

  return null;
}
