export type PwaPlatform = 'ios' | 'android' | 'desktop';
export type PwaInstallState = 'installed' | 'prompt' | 'guide';

export function detectPwaPlatform(userAgent: string, maxTouchPoints = 0): PwaPlatform {
  const ua = (userAgent || '').toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) {
    return 'ios';
  }
  // iPadOS 13+ reports Macintosh with multi-touch support
  if (ua.includes('macintosh') && maxTouchPoints > 1) {
    return 'ios';
  }
  if (/android/.test(ua)) {
    return 'android';
  }
  return 'desktop';
}

export function getPwaInstallState(params: {
  isStandalone: boolean;
  hasDeferredPrompt: boolean;
}): PwaInstallState {
  if (params.isStandalone) return 'installed';
  if (params.hasDeferredPrompt) return 'prompt';
  return 'guide';
}
