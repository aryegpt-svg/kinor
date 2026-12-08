/** Installing Kinor as an app: the browser's own install prompt, and how to tell where we are running. */
import { useEffect, useState } from 'react';

interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

if (typeof window !== 'undefined') {
  // Chrome, Edge and Android offer an install prompt; keep it until the person asks to install.
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallPrompt; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; notify(); });
}

export const isStandalone = () =>
  typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent);
/** Any iPhone or iPad browser (iPadOS reports itself as a Mac with touch). Safari, and Chrome or Edge on iOS 16.4+, can add to the Home Screen. */
export const isIOS = () => /iphone|ipad|ipod/i.test(ua()) || (/macintosh/i.test(ua()) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
export const isAndroid = () => /android/i.test(ua());
/** Browsers built into other apps (Instagram, Facebook, WhatsApp's link viewer on Android, Google app…) can't install web apps. */
export const isInAppBrowser = () => /FBAN|FBAV|Instagram|Line\/|GSA\/|; wv\)|WhatsApp|Snapchat|TikTok/i.test(ua());

/** The install prompt, when the browser offers one. */
export function useInstallPrompt() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return deferred
    ? async () => {
      const p = deferred!;
      await p.prompt();
      const { outcome } = await p.userChoice;
      if (outcome === 'accepted') { deferred = null; notify(); }
      return outcome;
    }
    : null;
}
