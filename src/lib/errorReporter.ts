/**
 * Error Reporter
 * 
 * This file re-exports from the modular error-reporter package.
 * The implementation has been refactored into separate modules for better maintainability:
 * 
 * - error-reporter/types.ts: Type definitions
 * - error-reporter/categorizer.ts: Error categorization logic
 * - error-reporter/deduplication.ts: Error deduplication system
 * - error-reporter/transport.ts: Error sending to backend
 * - error-reporter/console-interceptors.ts: Console.warn/error interceptors
 * - error-reporter/global-handlers.ts: Window error handlers
 * - error-reporter/index.ts: Main ErrorReporter class
 */

export { errorReporter } from './error-reporter';
export type { ErrorReport, ErrorCategory, ErrorContext } from './error-reporter';
