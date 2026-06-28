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

import type { ErrorReport } from './types';
import { sendError } from './transport';
import { installImmediateInterceptors } from './console-interceptors';
import { 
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
  private isInitialized = false;

  constructor() {
    if (typeof window === "undefined") return; // Skip in SSR

    try {
      // Console errors go via installImmediateInterceptors() at module load.
      setupGlobalErrorHandler({ onError: (report) => this.report(report) });
      setupUnhandledRejectionHandler({ onError: (report) => this.report(report) });

      this.isInitialized = true;
    } catch (err) {
      console.error("[ErrorReporter] Failed to initialize:", err);
    }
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

  public dispose(): void {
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
