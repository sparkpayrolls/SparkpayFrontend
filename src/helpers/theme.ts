import { useEffect, useLayoutEffect, useState } from 'react';
import { isFeatureOn } from './features';

// The dashboard, plus logging in and signing up: the pages the new look covers,
// and Speak up. The public website keeps its own theme (mkt-theme).
export const PAGES =
  /^\/(administrators|approvals|ask-hr|audit|check-inbox|create-account|employees|forgot-password|login|logout|organisations|overview|payroll|profile|remittance-payments|reset-password|speak-up|time-tracking|transactions|verify-email)(\/|$)/;

/**
 * T-02: light and dark for the dashboard (prd/t-dark-theme.md in
 * sparkpay-planning). Off until NEXT_PUBLIC_FEATURE_DARK_THEME is true: then
 * every page is light, as before, and Profile shows no theme choice.
 *
 * The choice is kept in this browser, so it survives a reload and a new log-in.
 */
export type ThemeChoice = 'light' | 'dark' | 'device';
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'sparkpay-theme';
const CHANGED = 'sparkpay-theme-change';
const DARK_QUERY = '(prefers-color-scheme: dark)';

export const THEME_CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'device', label: 'Same as device' },
];

export const hasThemeChoice = () => isFeatureOn('darkTheme');

/** The choice made in this browser. Same as device until someone picks. */
export const savedTheme = (): ThemeChoice => {
  try {
    const choice = window.localStorage.getItem(THEME_KEY);

    return choice === 'light' || choice === 'dark' ? choice : 'device';
  } catch {
    // no window on the server, or storage is blocked
    return 'device';
  }
};

export const saveTheme = (choice: ThemeChoice) => {
  try {
    window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    // storage is blocked: the choice lasts until the page is closed
  }
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: choice }));
};

const deviceIsDark = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia(DARK_QUERY).matches;

export const resolveTheme = (choice: ThemeChoice, darkDevice: boolean): Theme =>
  choice === 'device' ? (darkDevice ? 'dark' : 'light') : choice;

/**
 * Runs in pages/_document.tsx before the page is drawn, so a dark page never
 * opens white. Keep it in step with useTheme below.
 */
export const themeScript = () =>
  `(function(){try{if(!new RegExp(${JSON.stringify(
    PAGES.source,
  )}).test(location.pathname))return;var c=localStorage.getItem('${THEME_KEY}');var d=c==='dark'||(c!=='light'&&window.matchMedia&&window.matchMedia('${DARK_QUERY}').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');}catch(e){}})();`;

const useBrowserLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Puts the theme on the whole page, pop-ups and side panels included, and
 * follows the device live while the choice is Same as device.
 */
export const useTheme = (pathname: string, configReady: boolean) => {
  const on = configReady && hasThemeChoice() && PAGES.test(pathname);

  useBrowserLayoutEffect(() => {
    const html = document.documentElement;

    // until the settings load, keep what the script in _document set
    if (!configReady) return;

    if (!on) {
      html.removeAttribute('data-theme');
      return;
    }

    const apply = () =>
      html.setAttribute('data-theme', resolveTheme(savedTheme(), deviceIsDark()));
    const media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(DARK_QUERY)
        : null;
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY) apply();
    };

    apply();
    media?.addEventListener?.('change', apply);
    window.addEventListener(CHANGED, apply);
    window.addEventListener('storage', onStorage);

    return () => {
      media?.removeEventListener?.('change', apply);
      window.removeEventListener(CHANGED, apply);
      window.removeEventListener('storage', onStorage);
    };
  }, [on, configReady]);
};

const currentTheme = (): Theme =>
  typeof document !== 'undefined' &&
  document.documentElement.getAttribute('data-theme') === 'dark'
    ? 'dark'
    : 'light';

/** The theme on the page now, for things drawn on a canvas such as charts. */
export const usePageTheme = (): Theme => {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(currentTheme()));

    setTheme(currentTheme());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    return () => observer.disconnect();
  }, []);

  return theme;
};
