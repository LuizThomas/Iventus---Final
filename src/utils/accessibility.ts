export type FontScaleStep = -1 | 0 | 1 | 2;

export interface AccessibilityPreferences {
  fontStep: FontScaleStep;
  highContrast: boolean;
  grayscale: boolean;
  highlightLinks: boolean;
  dyslexiaFont: boolean;
  reduceMotion: boolean;
}

export interface CookieConsentPreferences {
  decided: boolean;
  essential: true;
  preferences: boolean;
  analytics: boolean;
  updatedAt: string;
}

export type LegalDocumentTab = 'privacidade' | 'termos' | 'cookies' | 'cancelamento';

const A11Y_STORAGE_KEY = 'ifce_iventus_a11y_v1';
const CONSENT_STORAGE_KEY = 'ifce_iventus_cookie_consent_v1';

export const DEFAULT_A11Y_PREFERENCES: AccessibilityPreferences = {
  fontStep: 0,
  highContrast: false,
  grayscale: false,
  highlightLinks: false,
  dyslexiaFont: false,
  reduceMotion: false,
};

const FONT_STEP_PERCENT: Record<FontScaleStep, string> = {
  [-1]: '90%',
  [0]: '100%',
  [1]: '112.5%',
  [2]: '125%',
};

export function getFontPercentLabel(step: FontScaleStep): string {
  switch (step) {
    case -1:
      return '90%';
    case 0:
      return '100%';
    case 1:
      return '112%';
    case 2:
      return '125%';
  }
}

export function loadAccessibilityPreferences(): AccessibilityPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_A11Y_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_A11Y_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<AccessibilityPreferences>;
    const fontStep: FontScaleStep =
      parsed.fontStep === -1 || parsed.fontStep === 0 || parsed.fontStep === 1 || parsed.fontStep === 2
        ? parsed.fontStep
        : 0;
    return {
      fontStep,
      highContrast: Boolean(parsed.highContrast),
      grayscale: Boolean(parsed.grayscale),
      highlightLinks: Boolean(parsed.highlightLinks),
      dyslexiaFont: Boolean(parsed.dyslexiaFont),
      reduceMotion: Boolean(parsed.reduceMotion),
    };
  } catch {
    return { ...DEFAULT_A11Y_PREFERENCES };
  }
}

export function saveAccessibilityPreferences(prefs: AccessibilityPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota failures
  }
}

export function clearAccessibilityPreferences(): AccessibilityPreferences {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(A11Y_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  const reset = { ...DEFAULT_A11Y_PREFERENCES };
  applyAccessibilityPreferences(reset);
  return reset;
}

export function applyAccessibilityPreferences(prefs: AccessibilityPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  root.style.fontSize = prefs.fontStep === 0 ? '' : FONT_STEP_PERCENT[prefs.fontStep];
  root.classList.toggle('iv-a11y-high-contrast', prefs.highContrast);
  root.classList.toggle('iv-a11y-grayscale', prefs.grayscale);
  root.classList.toggle('iv-a11y-highlight-links', prefs.highlightLinks);
  root.classList.toggle('iv-a11y-dyslexia', prefs.dyslexiaFont);
  root.classList.toggle('iv-a11y-reduce-motion', prefs.reduceMotion);
}

export function loadCookieConsent(): CookieConsentPreferences | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentPreferences>;
    if (!parsed || typeof parsed !== 'object' || parsed.decided !== true) return null;
    return {
      decided: true,
      essential: true,
      preferences: Boolean(parsed.preferences),
      analytics: Boolean(parsed.analytics),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCookieConsent(
  preferences: boolean,
  analytics: boolean
): CookieConsentPreferences {
  const payload: CookieConsentPreferences = {
    decided: true,
    essential: true,
    preferences,
    analytics,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage failures
    }
  }
  return payload;
}

export function openLegalDocumentModal(tab: LegalDocumentTab): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<LegalDocumentTab>('iv:open-legal', { detail: tab }));
}

export function openCookiePreferencesBanner(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('iv:open-cookies'));
}
