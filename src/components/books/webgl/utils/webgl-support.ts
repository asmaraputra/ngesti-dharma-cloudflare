/**
 * Probe browser WebGL support. Cached in sessionStorage to avoid creating
 * a fresh canvas on every reader mount.
 */

const CACHE_KEY = 'ngesti-webgl-support';

interface SupportInfo {
  supported: boolean;
  version: 1 | 2 | 0;
  reason?: string;
}

function probe(): SupportInfo {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: false, version: 0, reason: 'no-window' };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2');
    if (gl2) {
      // Some embedded GPUs report webgl2 but fail on shader compile. We can
      // only catch those at runtime in the engine; here we assume support.
      return { supported: true, version: 2 };
    }
    const gl1 = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl1) {
      return { supported: true, version: 1 };
    }
    return { supported: false, version: 0, reason: 'no-context' };
  } catch (error) {
    return {
      supported: false,
      version: 0,
      reason: error instanceof Error ? error.message : 'probe-failed',
    };
  }
}

export function detectWebGLSupport(): SupportInfo {
  if (typeof window === 'undefined') {
    return { supported: false, version: 0, reason: 'no-window' };
  }
  try {
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as SupportInfo;
      if (typeof parsed.supported === 'boolean') return parsed;
    }
  } catch {
    // Ignore storage errors (private mode, quota); fall through to fresh probe.
  }

  const info = probe();
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(info));
  } catch {
    // Ignore.
  }
  return info;
}

export function clearWebGLSupportCache(): void {
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore.
  }
}
