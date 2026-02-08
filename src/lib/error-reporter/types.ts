/**
 * Error Reporter Types
 * Shared type definitions for the error reporting system
 */

export interface BaseErrorData {
  url: string;
  timestamp: string;
}

export interface ErrorReport extends BaseErrorData {
  message: string;
  stack?: string;
  componentStack?: string;
  errorBoundary?: boolean;
  errorBoundaryProps?: Record<string, unknown>;
  source?: string;
  lineno?: number;
  colno?: number;
  error?: unknown;
  level: "error" | "warning" | "info";
  parsedStack?: string;
  category?: ErrorCategory;
}

export type ErrorCategory = "react" | "javascript" | "network" | "user" | "unknown";

export type ConsoleMethod = "warn" | "error";
export type ConsoleArgs = unknown[];

export interface ErrorFilterResult {
  shouldReport: boolean;
  reason?: string;
}

export interface ErrorContext {
  message: string;
  stack?: string;
  source?: string;
  url?: string;
  level: "error" | "warning" | "info";
}

export interface ErrorPrecedence {
  hasSourceCode: boolean;
  isWarning: boolean;
  stackDepth: number;
  timestamp: number;
}

export type WrappedConsoleFn = ((...args: unknown[]) => void) & {
  __errorReporterWrapped?: boolean;
};

export type ConsoleNative = (...args: unknown[]) => void;

export type ImmediatePayload = Pick<
  ErrorReport,
  "message" | "stack" | "url" | "timestamp" | "level" | "category"
>;
