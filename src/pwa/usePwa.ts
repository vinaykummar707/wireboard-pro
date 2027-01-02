import { useCallback, useEffect, useRef, useState } from 'react';
import { flushBoardSave } from '../store/useBoardStore';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

interface LaunchParams {
  files?: Array<{ getFile(): Promise<File> }>;
}

interface LaunchQueue {
  setConsumer(consumer: (launchParams: LaunchParams) => void | Promise<void>): void;
}

declare global {
  interface Window {
    launchQueue?: LaunchQueue;
  }
}

export interface PwaState {
  isOnline: boolean;
  isStandalone: boolean;
  isIos: boolean;
  canInstall: boolean;
  updateAvailable: boolean;
  offlineReady: boolean;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'ios' | 'unavailable'>;
  applyUpdate: () => Promise<void>;
  dismissUpdate: () => void;
  dismissOfflineReady: () => void;
}

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000; // 60 minutes

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    nav.standalone === true
  );
}

function detectIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function usePwa(): PwaState {
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [isStandalone, setIsStandalone] = useState<boolean>(detectStandalone);
  const [isIos] = useState<boolean>(detectIos);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef(false);

  // Track online/offline and standalone display mode
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void registrationRef.current?.update();
    };
    const onOffline = () => setIsOnline(false);

    const media = window.matchMedia('(display-mode: standalone)');
    const onDisplayChange = () => setIsStandalone(detectStandalone());

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    media.addEventListener?.('change', onDisplayChange);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      media.removeEventListener?.('change', onDisplayChange);
    };
  }, []);

  // Capture browser install prompt
  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // Register production Service Worker and listen for updates
  useEffect(() => {
    if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    let intervalId: number | undefined;

    const onControllerChange = () => {
      if (reloadingRef.current) return;
      reloadingRef.current = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    const trackInstalling = (worker: ServiceWorker) => {
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') {
          if (navigator.serviceWorker.controller) {
            setUpdateAvailable(true);
          } else {
            setOfflineReady(true);
          }
        }
      });
    };

    const register = async () => {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        registrationRef.current = reg;

        if (reg.waiting && navigator.serviceWorker.controller) {
          setUpdateAvailable(true);
        }

        if (reg.installing) {
          trackInstalling(reg.installing);
        }

        reg.addEventListener('updatefound', () => {
          if (reg.installing) trackInstalling(reg.installing);
        });

        intervalId = window.setInterval(() => {
          if (navigator.onLine) void reg.update();
        }, UPDATE_CHECK_INTERVAL_MS);
      } catch {
        // Service worker registration may fail on insecure HTTP non-localhost origins; fail silently.
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void registrationRef.current?.update();
      }
    };

    void register();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      if (intervalId) window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return outcome;
    }
    if (isIos && !isStandalone) {
      return 'ios';
    }
    return 'unavailable';
  }, [deferredPrompt, isIos, isStandalone]);

  const applyUpdate = useCallback(async () => {
    // Always flush any pending IndexedDB board changes before reloading
    flushBoardSave();
    const waiting = registrationRef.current?.waiting;
    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }, []);

  const dismissUpdate = useCallback(() => setUpdateAvailable(false), []);
  const dismissOfflineReady = useCallback(() => setOfflineReady(false), []);

  return {
    isOnline,
    isStandalone,
    isIos,
    canInstall: !isStandalone && (Boolean(deferredPrompt) || isIos),
    updateAvailable,
    offlineReady,
    promptInstall,
    applyUpdate,
    dismissUpdate,
    dismissOfflineReady,
  };
}

export function usePwaLaunchQueue(onBackupFile: (file: File) => void) {
  const handlerRef = useRef(onBackupFile);
  handlerRef.current = onBackupFile;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.launchQueue) return;
    window.launchQueue.setConsumer(async (launchParams) => {
      const firstHandle = launchParams.files?.[0];
      if (!firstHandle) return;
      try {
        const file = await firstHandle.getFile();
        if (file) handlerRef.current(file);
      } catch {
        // Ignore unreadable OS launch file
      }
    });
  }, []);
}
