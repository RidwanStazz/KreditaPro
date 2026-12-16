import { useEffect, useState } from 'react';
import { detectPwaPlatform, getPwaInstallState, type PwaPlatform } from '../utils/pwa';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaStoreSnapshot {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  platform: PwaPlatform;
  inIframe: boolean;
}

function readStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function readInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

let snapshot: PwaStoreSnapshot = {
  deferredPrompt: null,
  isInstalled: readStandalone(),
  platform:
    typeof navigator !== 'undefined'
      ? detectPwaPlatform(navigator.userAgent, navigator.maxTouchPoints)
      : 'desktop',
  inIframe: readInIframe(),
};

const listeners = new Set<() => void>();
let initialized = false;

function emit(next: Partial<PwaStoreSnapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((listener) => listener());
}

function ensureInitialized() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const handleBeforeInstallPrompt = (e: Event) => {
    e.preventDefault();
    emit({ deferredPrompt: e as BeforeInstallPromptEvent, isInstalled: false });
  };

  const handleAppInstalled = () => {
    emit({ isInstalled: true, deferredPrompt: null });
  };

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  const handleDisplayModeChange = (e: MediaQueryListEvent) => {
    if (e.matches) {
      emit({ isInstalled: true, deferredPrompt: null });
    }
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
  mediaQuery.addEventListener('change', handleDisplayModeChange);
}

if (typeof window !== 'undefined') {
  ensureInitialized();
}

export function usePWAInstall() {
  const [state, setState] = useState<PwaStoreSnapshot>(() => {
    ensureInitialized();
    return snapshot;
  });

  useEffect(() => {
    ensureInitialized();
    const update = () => setState(snapshot);
    listeners.add(update);
    update();
    return () => {
      listeners.delete(update);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = snapshot.deferredPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      emit({ isInstalled: true, deferredPrompt: null });
      return true;
    }
    emit({ deferredPrompt: null });
    return false;
  };

  const installState = getPwaInstallState({
    isStandalone: state.isInstalled,
    hasDeferredPrompt: Boolean(state.deferredPrompt),
  });

  return {
    isInstallable: installState === 'prompt',
    isInstalled: installState === 'installed',
    isIOS: state.platform === 'ios',
    isAndroid: state.platform === 'android',
    platform: state.platform,
    inIframe: state.inIframe,
    install,
  };
}
