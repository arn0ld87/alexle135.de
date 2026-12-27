/// <reference types="vite-plugin-pwa/client" />
import { registerSW } from 'virtual:pwa-register';

/** What the service worker is up to. */
export const pwa = $state<{ possible: boolean; offline: boolean; refresh: (() => void) | null }>({
  // Missing on plain http, except for localhost.
  possible: 'serviceWorker' in navigator,
  offline: false,
  refresh: null,
});

export function startPwa(): void {
  if (!pwa.possible) return;
  const update = registerSW({
    immediate: true,
    onOfflineReady: () => (pwa.offline = true),
    onNeedRefresh: () => (pwa.refresh = () => void update(true)),
    onRegisteredSW: (_url, registration) => {
      if (registration?.active) pwa.offline = true;
    },
    onRegisterError: () => (pwa.possible = false),
  });
}
