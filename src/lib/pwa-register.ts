// Service worker registration helper.
// Uses the auto-generated `virtual:pwa-register` module from vite-plugin-pwa.
// Prompt mode (registerType: "prompt" in vite.config.ts): the new SW installs
// but stays "waiting" and does NOT auto-reload. It activates on the next natural
// navigation. Wire a real update toast into `onNeedRefresh` if desired later.

export async function registerPWA(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;

  try {
    // eslint-disable-next-line import/no-unresolved -- provided by vite-plugin-pwa virtual module at build time
    const { registerSW } = await import('virtual:pwa-register');
    registerSW({
      immediate: true,
      // ponytail: empty onNeedRefresh switches vite-plugin-pwa out of autoUpdate mode,
      // preventing the automatic location.reload() that caused mid-session refreshes on mobile.
      // New SW stays in "waiting" state; activates on next natural page load.
      onNeedRefresh() {},
      onRegisteredSW(_swUrl, registration) {
        // Periodically check for SW updates while the app is open.
        if (!registration) return;
        setInterval(
          () => {
            if (document.visibilityState !== 'visible') return;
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
