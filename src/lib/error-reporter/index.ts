/**
 * Error Reporter Module
 * 
 * A modular error reporting system for client-side error tracking.
 * 
 * This module is organized into:
 * - types.ts: Type definitions
 * - categorizer.ts: Error categorization logic
 * - deduplication.ts: Error deduplication system
 * - transport.ts: Error sending to backend
 * - console-interceptors.ts: Console.warn/error interceptors
 * - global-handlers.ts: Window error handlers
 * - index.ts: Main ErrorReporter class
 */

export * from './types';
export { categorize, isReactRouterFutureFlagMessage, isDeprecatedReactWarningMessage } from './categorizer';
export { GlobalErrorDeduplication, globalDeduplication } from './deduplication';
export { sendError, sendImmediateError } from './transport';
export { 
  formatConsoleArgs, 
  hasRelevantSourceInStack, 
  createImmediateErrorPayload,
  shouldReportImmediate,
  installImmediateInterceptors,
  REACT_WARNING_PATTERN,
  WARNING_PREFIX,
  CONSOLE_ERROR_PREFIX,
} from './console-interceptors';
export { 
  createBaseErrorData, 
  createErrorPayload, 
  parseStackTrace, 
  filterError,
  setupGlobalErrorHandler,
  setupUnhandledRejectionHandler,
} from './global-handlers';

import type { ErrorReport, ConsoleMethod, WrappedConsoleFn, ErrorContext } from './types';
import { categorize } from './categorizer';
import { sendError } from './transport';
import { 
  formatConsoleArgs, 
  installImmediateInterceptors,
  REACT_WARNING_PATTERN,
  WARNING_PREFIX,
  CONSOLE_ERROR_PREFIX,
} from './console-interceptors';
import { 
  createErrorPayload, 
  parseStackTrace, 
  filterError,
  setupGlobalErrorHandler,
  setupUnhandledRejectionHandler,
} from './global-handlers';

/**
 * Main ErrorReporter class
 * Orchestrates error collection, filtering, and reporting
 */
class ErrorReporter {
  private errorQueue: ErrorReport[] = [];
  private isReporting = false;
  private readonly maxQueueSize = 10;
  private originalConsoleWarn: typeof console.warn | null = null;
  private originalConsoleError: typeof console.error | null = null;
  private isInitialized = false;

  constructor() {
    if (typeof window === "undefined") return; // Skip in SSR

    try {
      this.setupConsoleInterceptors();
      setupGlobalErrorHandler({ onError: (report) => this.report(report) });
      setupUnhandledRejectionHandler({ onError: (report) => this.report(report) });

      this.isInitialized = true;
    } catch (err) {
      console.error("[ErrorReporter] Failed to initialize:", err);
    }
  }

  private createConsoleInterceptor(
    method: ConsoleMethod,
    original: typeof console.warn | typeof console.error,
    prefix: string
  ) {
    return (...args: unknown[]) => {
      // Call original first
      original.apply(console, args);

      try {
        const message = formatConsoleArgs(args);
        const stack = new Error().stack;
        const level =
          method === "warn" && message.includes(REACT_WARNING_PATTERN)
            ? "warning"
            : "error";

        const context: ErrorContext = {
          message: `${prefix} ${message}`,
          stack,
          level,
          url: window.location.href,
        };

        const filterResult = filterError(context);
        if (!filterResult.shouldReport) return;

        const payload = createErrorPayload({
          message: context.message,
          stack,
          parsedStack: parseStackTrace(stack),
          level,
        });

        this.report(payload);
      } catch {
        // Fail silently
      }
    };
  }

  private setupConsoleInterceptors() {
    this.originalConsoleWarn = console.warn;
    this.originalConsoleError = console.error;

    const currentWarn = console.warn as WrappedConsoleFn;
    const currentError = console.error as WrappedConsoleFn;
    
    // If already wrapped by immediate interceptors, do not wrap again
    if (
      currentWarn.__errorReporterWrapped &&
      currentError.__errorReporterWrapped
    ) {
      return;
    }

    console.error = this.createConsoleInterceptor(
      "error",
      this.originalConsoleError!,
      CONSOLE_ERROR_PREFIX
    );
    console.warn = this.createConsoleInterceptor(
      "warn",
      this.originalConsoleWarn!,
      WARNING_PREFIX
    );
  }

  public report(error: ErrorReport): void {
    if (!this.isInitialized || typeof window === "undefined") {
      return;
    }

    try {
      this.errorQueue.push(error);

      // Limit queue size
      if (this.errorQueue.length > this.maxQueueSize) {
        this.errorQueue.shift(); // Remove oldest error
      }

      // Process queue
      this.processQueue();
    } catch {
      // Swallow reporting errors in client
    }
  }

  private async processQueue() {
    if (this.isReporting || this.errorQueue.length === 0) {
      return;
    }

    this.isReporting = true;
    const errorsToReport = [...this.errorQueue];
    this.errorQueue = [];

    try {
      for (const error of errorsToReport) {
        await sendError(error);
      }
    } catch (err) {
      // If reporting fails, add errors back to queue
      console.error("[ErrorReporter] Failed to report errors:", err);
      this.errorQueue.unshift(...errorsToReport);
    } finally {
      this.isReporting = false;
    }
  }

  // Cleanup method for proper disposal
  public dispose(): void {
    if (this.originalConsoleWarn) {
      console.warn = this.originalConsoleWarn;
    }
    if (this.originalConsoleError) {
      console.error = this.originalConsoleError;
    }
    this.isInitialized = false;
  }
}

// Install immediate interceptors at module load time
installImmediateInterceptors();

// Create singleton instance
export const errorReporter = new ErrorReporter();

// Cleanup on page unload
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    errorReporter.dispose();
  });
}
