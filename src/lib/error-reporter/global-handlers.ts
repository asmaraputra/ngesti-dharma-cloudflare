/**
 * Global Handlers
 * Sets up window.onerror and unhandledrejection handlers
 */

import type { ErrorContext, ErrorReport, BaseErrorData } from './types';
import { categorize, isReactRouterFutureFlagMessage, isDeprecatedReactWarningMessage } from './categorizer';
import { globalDeduplication } from './deduplication';
import { hasRelevantSourceInStack, VENDOR_PATTERNS } from './console-interceptors';
import { safeReportUrl } from './safe-url';

export interface GlobalHandlerCallbacks {
  onError: (report: ErrorReport) => void;
}

/**
 * Create base error data with current URL and timestamp
 */
export function createBaseErrorData(): BaseErrorData {
  return {
    url: safeReportUrl(),
    timestamp: new Date().toISOString(),
  };
}

/**
 * Create error payload from partial data
 */
export function createErrorPayload(
  data: Partial<ErrorReport> & { message: string }
): ErrorReport {
  const baseData = createBaseErrorData();
  return {
    ...baseData,
    level: (data.level ?? "error") as "error" | "warning" | "info",
    category: categorize(data.message),
    ...data,
  };
}

/**
 * Parse stack trace for better readability
 */
export function parseStackTrace(stack?: string): string {
  if (!stack) return "";

  try {
    const lines = stack.split("\n");
    const parsedLines: string[] = [];

    for (const line of lines) {
      // Skip generic error lines
      if (line.includes("Error") && !line.includes("at ")) continue;

      let parsedLine = line.trim();

      // Look for React component patterns in source files
      const componentMatch = line.match(
        /at (\w+) \(.*?\/src\/(.*?):(\d+):(\d+)\)/
      );
      if (componentMatch) {
        const [, componentName, filePath, lineNum, colNum] = componentMatch;
        parsedLine = `    at ${componentName} (${filePath}:${lineNum}:${colNum})`;
      } else {
        // Look for any patterns in src directory
        const srcMatch = line.match(/at.*?\/src\/(.*?):(\d+):(\d+)/);
        if (srcMatch) {
          const [, filePath, lineNum, colNum] = srcMatch;
          parsedLine = `    at ${filePath}:${lineNum}:${colNum}`;
        } else {
          // Look for function names at the start of lines
          const functionMatch = line.match(/at\s+(\w+)\s+\(/);
          if (functionMatch) {
            parsedLine = line;
          }
        }
      }

      if (parsedLine) {
        parsedLines.push(parsedLine);
      }
    }

    return parsedLines.join("\n");
  } catch {
    return stack; // Return original if parsing fails
  }
}

/**
 * Filter errors to determine if they should be reported
 */
export function filterError(context: ErrorContext): { shouldReport: boolean; reason?: string } {
  const { message, stack, level, source } = context;

  // Skip our own debug messages
  if (message.includes("[ErrorReporter]")) {
    return { shouldReport: false, reason: "internal_debug" };
  }

  // Skip React Router future flag warnings
  if (isReactRouterFutureFlagMessage(message)) {
    return { shouldReport: false, reason: "react_router_future_flag" };
  }

  // Skip deprecated React lifecycle warnings
  if (level === "warning" && isDeprecatedReactWarningMessage(message)) {
    return { shouldReport: false, reason: "deprecated_react_warning" };
  }

  // For uncaught errors, require relevant source code in stack trace
  if (
    level === "error" &&
    message.includes("Uncaught Error") &&
    !hasRelevantSourceInStack(stack)
  ) {
    return { shouldReport: false, reason: "no_relevant_source" };
  }

  // For general errors from vendor code only, skip if no source code involvement
  if (
    level === "error" &&
    source &&
    VENDOR_PATTERNS.some((pattern) => pattern.test(source)) &&
    !hasRelevantSourceInStack(stack)
  ) {
    return { shouldReport: false, reason: "vendor_only_error" };
  }

  // Use global deduplication to handle precedence and avoid duplicates
  const deduplicationResult = globalDeduplication.shouldReport(context, false);
  if (!deduplicationResult.shouldReport) {
    return { shouldReport: false, reason: deduplicationResult.reason };
  }

  return { shouldReport: true };
}

/**
 * Setup global window.onerror handler
 */
export function setupGlobalErrorHandler(callbacks: GlobalHandlerCallbacks): void {
  const originalHandler = window.onerror;
  
  window.onerror = (message, source, lineno, colno, error) => {
    const errorMessage =
      typeof message === "string" ? message : "Unknown error";

    const context: ErrorContext = {
      message: errorMessage,
      stack: error?.stack,
      source: source || undefined,
      level: "error",
      url: safeReportUrl(),
    };

    const filterResult = filterError(context);
    if (!filterResult.shouldReport) {
      // Still call original handler even if we don't report
      if (originalHandler) {
        return originalHandler(message, source, lineno, colno, error);
      }
      return true;
    }

    const payload = createErrorPayload({
      message: errorMessage,
      stack: error?.stack,
      parsedStack: parseStackTrace(error?.stack),
      source: source || undefined,
      lineno: lineno || undefined,
      colno: colno || undefined,
      error: error,
    });

    callbacks.onError(payload);

    // Call original handler if it exists
    if (originalHandler) {
      return originalHandler(message, source, lineno, colno, error);
    }
    return true; // Prevent default browser error handling
  };
}

/**
 * Setup unhandled promise rejection handler
 */
export function setupUnhandledRejectionHandler(callbacks: GlobalHandlerCallbacks): void {
  window.addEventListener("unhandledrejection", (event) => {
    const error = event.reason;
    const errorMessage = error?.message || "Unhandled Promise Rejection";

    const context: ErrorContext = {
      message: errorMessage,
      stack: error?.stack,
      level: "error",
      url: safeReportUrl(),
    };

    const filterResult = filterError(context);
    if (!filterResult.shouldReport) return;

    const payload = createErrorPayload({
      message: errorMessage,
      stack: error?.stack,
      parsedStack: parseStackTrace(error?.stack),
      error: error,
    });

    callbacks.onError(payload);
  });
}
