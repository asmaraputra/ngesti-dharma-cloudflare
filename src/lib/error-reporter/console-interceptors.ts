/**
 * Console Interceptors
 * Intercepts console.warn and console.error to capture and report errors
 */

import type { 
  ConsoleArgs, 
  ConsoleNative, 
  WrappedConsoleFn, 
  ErrorContext,
  ImmediatePayload 
} from './types';
import { categorize, isReactRouterFutureFlagMessage, isDeprecatedReactWarningMessage, isVendorVersionNagMessage } from './categorizer';
import { globalDeduplication } from './deduplication';
import { sendImmediateError } from './transport';
import { safeReportUrl } from './safe-url';

// Constants
export const REACT_WARNING_PATTERN = "Warning:" as const;
export const WARNING_PREFIX = "[WARNING]" as const;
export const CONSOLE_ERROR_PREFIX = "[CONSOLE ERROR]" as const;

export const SOURCE_FILE_PATTERNS: ReadonlyArray<RegExp> = [
  /\.tsx?$/,
  /\.jsx?$/,
  /\/src\//,
];

export const VENDOR_PATTERNS: ReadonlyArray<RegExp> = [
  /node_modules/,
  /\.vite/,
  /chunk-/,
  /deps/,
];

/**
 * Format console arguments to string
 */
export function formatConsoleArgs(args: ConsoleArgs): string {
  return args
    .map((arg) =>
      typeof arg === "string"
        ? arg
        : typeof arg === "object" && arg
        ? JSON.stringify(arg, null, 2)
        : String(arg)
    )
    .join(" ");
}

/**
 * Check if stack trace has relevant source code (not just vendor code)
 */
export function hasRelevantSourceInStack(stack?: string): boolean {
  if (!stack) return false;
  const lines = stack.split("\n");
  const hasSourceFiles = lines.some((line) =>
    SOURCE_FILE_PATTERNS.some((pat) => pat.test(line))
  );
  if (hasSourceFiles) return true;

  const isAllVendor = lines.every(
    (line) =>
      line.trim() === "" ||
      line.includes("Error") ||
      VENDOR_PATTERNS.some((pat) => pat.test(line))
  );
  return !isAllVendor;
}

/**
 * Create immediate error payload
 */
export function createImmediateErrorPayload(
  message: string,
  level: "warning" | "error"
): ImmediatePayload {
  return {
    message,
    stack: new Error().stack,
    url: safeReportUrl(),
    timestamp: new Date().toISOString(),
    level,
    category: categorize(message),
  };
}

/**
 * Determine if immediate error should be reported
 */
export function shouldReportImmediate(context: ErrorContext): boolean {
  const { message, stack, level } = context;

  // Skip internal debug messages
  if (message.includes("[ErrorReporter]")) return false;

  // Skip React Router future flag warnings
  if (isReactRouterFutureFlagMessage(message)) return false;

  // Skip deprecated React lifecycle warnings
  if (level === "warning" && isDeprecatedReactWarningMessage(message)) return false;

  // Skip third-party package version nags (e.g. "react-grab is outdated")
  if (isVendorVersionNagMessage(message)) return false;

  // Skip noisy transient image loading logs.
  // OptimizedImage may emit retries/timeouts/fallback/exhausted events that are expected and recoverable.
  if (message.includes("[Image Error]") ||
      message.includes("[Image Retry]") ||
      message.includes("[Image Timeout]") ||
      message.includes("[Image Fallback]")) {
    return false;
  }

  // For errors without proper source code, skip them
  const hasSourceCode = stack
    ? stack
        .split("\n")
        .some(
          (line) =>
            /\.tsx?$/.test(line) || /\.jsx?$/.test(line) || /\/src\//.test(line)
        )
    : false;

  // Skip uncaught errors without source code
  if (level === "error" && message.includes("Uncaught Error") && !hasSourceCode)
    return false;

  // Skip Maximum update depth errors without source code
  if (message.includes("Maximum update depth exceeded") && !hasSourceCode)
    return false;

  // Use global deduplication with immediate flag
  const deduplicationResult = globalDeduplication.shouldReport(context, true);
  return deduplicationResult.shouldReport;
}

/**
 * Create immediate console interceptor
 */
export function createImmediateInterceptor(
  original: ConsoleNative,
  prefix: string,
  defaultLevel: "warning" | "error"
): WrappedConsoleFn {
  const interceptor = function (...args: unknown[]) {
    original.apply(console, args);

    try {
      const message = formatConsoleArgs(args);
      const stack = new Error().stack;
      const level = message.includes("Warning:") ? "warning" : defaultLevel;

      const context: ErrorContext = {
        message: `${prefix} ${message}`,
        stack,
        level,
        url: safeReportUrl(),
      };

      if (shouldReportImmediate(context)) {
        const payload = createImmediateErrorPayload(context.message, level);
        sendImmediateError(payload);
      }
    } catch {
      // Fail silently
    }
  } as WrappedConsoleFn;
  
  interceptor.__errorReporterWrapped = true;
  return interceptor;
}

/**
 * Install immediate console interceptors
 * Called at module load time to intercept console methods before React caches them
 */
export function installImmediateInterceptors(): void {
  if (typeof window === "undefined") return;

  const originalWarn = console.warn;
  const originalError = console.error;

  console.warn = createImmediateInterceptor(
    originalWarn,
    WARNING_PREFIX,
    "warning"
  );
  console.error = createImmediateInterceptor(
    originalError,
    CONSOLE_ERROR_PREFIX,
    "error"
  );
}
