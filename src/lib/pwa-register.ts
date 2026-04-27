// Service worker registration helper.
// Uses the auto-generated `virtual:pwa-register` module from vite-plugin-pwa.
// We do not surface an update toast for now to keep UX simple — autoUpdate
// will refresh on next navigation. Wire `onNeedRefresh` if a manual prompt
// is desired later.

export async function registerPWA(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;

  try {
    // eslint-disable-next-line import/no-unresolved -- provided by vite-plugin-pwa virtual module at build time
    const { registerSW } = await import('virtual:pwa-register');
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        // Periodically check for SW updates while the app is open.
        if (!registration) return;
        setInterval(
          () => {
            registration.update().catch(() => {});
          },
          60 * 60 * 1000, // 1 hour
        );
      },
    });
  } catch (error) {
    console.warn('[PWA] Registration failed', error);
  }
}
