/**
 * Error Categorizer
 * Categorizes errors based on their message content
 */

import type { ErrorCategory } from './types';

/**
 * Categorize error based on message content
 */
export function categorize(message: string): ErrorCategory {
  if (message.includes("Warning:") || message.includes("React")) return "react";
  if (
    message.includes("fetch") ||
    message.includes("network") ||
    message.includes("Failed to load")
  )
    return "network";
  if (
    message.includes("TypeError") ||
    message.includes("ReferenceError") ||
    message.includes("SyntaxError")
  )
    return "javascript";
  return "unknown";
}

/**
 * Check if message is a React Router future flag warning (should be ignored)
 */
export function isReactRouterFutureFlagMessage(message: string): boolean {
  const futurePatterns = [
    /React Router Future Flag Warning/i,
    /future flag to opt-in early/i,
    /reactrouter\.com.*upgrading.*future/i,
    /v7_\w+.*future flag/i,
  ];
  return futurePatterns.some((p) => p.test(message));
}

/**
 * Check if message is a deprecated React lifecycle warning (should be ignored)
 */
export function isDeprecatedReactWarningMessage(message: string): boolean {
  const deprecatedPatterns = [
    /componentWillReceiveProps/,
    /componentWillMount/,
    /componentWillUpdate/,
    /UNSAFE_componentWill/,
  ];
  return deprecatedPatterns.some((p) => p.test(message));
}

/**
 * Check if message is a third-party package version nag (should be ignored).
 * These originate from vendor code and carry no actionable signal for our app.
 */
export function isVendorVersionNagMessage(message: string): boolean {
  const nagPatterns = [
    /is outdated.*latest/i,
    /run.*upgrade/i,
    /npx.*upgrade/i,
    /new version available/i,
  ];
  return nagPatterns.some((p) => p.test(message));
}
