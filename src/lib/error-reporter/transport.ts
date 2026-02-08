/**
 * Error Transport
 * Handles sending error reports to the backend
 */

import type { ErrorReport, ImmediatePayload } from './types';

const REPORTING_ENDPOINT = "/api/client-errors";

/**
 * Send error report to backend
 */
export async function sendError(error: ErrorReport): Promise<void> {
  try {
    const response = await fetch(REPORTING_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(error),
    });

    if (!response.ok) {
      throw new Error(
        `Failed to report error: ${response.status} ${response.statusText}`
      );
    }

    const result = (await response.json()) as {
      success: boolean;
      error?: string;
    };

    if (!result.success) {
      throw new Error(result.error || "Unknown error occurred");
    }

    console.log(
      "[ErrorReporter] Error reported successfully:",
      error.message
    );
  } catch (err) {
    console.error("[ErrorReporter] Failed to send error:", err);
    throw err;
  }
}

/**
 * Send immediate error (used by console interceptors)
 */
export async function sendImmediateError(payload: ImmediatePayload): Promise<void> {
  try {
    await fetch(REPORTING_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // Fail silently
  }
}
