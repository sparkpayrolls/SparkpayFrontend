import { useEffect, useLayoutEffect, useState } from 'react';
import { isFeatureOn } from './features';
import { DASHBOARD_PAGES } from './new-look';

export type ThemeChoice = 'light' | 'dark' | 'device';

const KEY = 'sparkpay-theme';
const CHANGED = 'sparkpay-theme-changed';
const DEVICE_DARK = '(prefers-color-scheme: dark)';

const deviceTheme = () =>
  typeof window.matchMedia === 'function'
    ? window.matchMedia(DEVICE_DARK)
    : undefined;

/** What this person chose in this browser. Follows the device until then. */
export const savedTheme = (): ThemeChoice => {
  try {
    const choice = window.localStorage.getItem(KEY);

    return choice === 'light' || choice === 'dark' ? choice : 'device';
  } catch {
    // no window on the server, or storage is blocked
    return 'device';
  }
};

export const saveTheme = (choice: ThemeChoice) => {
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    // storage is blocked: the theme stays as it is
  }
  window.dispatchEvent(new Event(CHANGED));
};

/** For charts, which are drawn and cannot read color names. */
export const isDark = () =>
  typeof document !== 'undefined' &&
  document.documentElement.dataset.theme === 'dark';

/**
 * Runs before the first paint (pages/_document), so a dark page never flashes
 * white. `on` is the dark theme switch as the site was built; with it off the
 * script does nothing. With no choice yet it follows the device.
 */
export const themeScript = (on: boolean) =>
  on
    ? `(function(){try{var c=localStorage.getItem('${KEY}')||'device';if(${DASHBOARD_PAGES}.test(location.pathname)&&(c==='dark'||(c==='device'&&matchMedia('${DEVICE_DARK}').matches))){document.documentElement.setAttribute('data-theme','dark');}}catch(e){}})();`
    : '';

const useBrowserLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Puts the chosen theme on the whole page, pop-ups included. */
export const useTheme = (pathname: string, configReady: boolean) => {
  const on =
    configReady && isFeatureOn('darkTheme') && DASHBOARD_PAGES.test(pathname);

  useBrowserLayoutEffect(() => {
    if (!configReady) return;
    const root = document.documentElement;
    if (!on) {
      delete root.dataset.theme;
      return;
    }

    const device = deviceTheme();
    const show = () => {
      const choice = savedTheme();
      const theme = device?.matches ? 'dark' : 'light';
      const next = choice === 'device' ? theme : choice;
      if (root.dataset.theme === next) return;
      root.dataset.theme = next;
      window.dispatchEvent(new Event(CHANGED));
    };
    // remembered, so the next visit knows before it paints
    saveTheme(savedTheme());
    show();
    window.addEventListener(CHANGED, show);
    window.addEventListener('storage', show);
    device?.addEventListener?.('change', show);

    return () => {
      window.removeEventListener(CHANGED, show);
      window.removeEventListener('storage', show);
      device?.removeEventListener?.('change', show);
    };
  }, [on, configReady]);
};

/**
 * V-18: the person's choice, kept the same in every place that shows it (the
 * top bar and Profile).
 */
export const useThemeChoice = () => {
  const [choice, setChoice] = useState<ThemeChoice>(savedTheme);

  useEffect(() => {
    const update = () => setChoice(savedTheme());
    update();
    window.addEventListener(CHANGED, update);
    window.addEventListener('storage', update);

    return () => {
      window.removeEventListener(CHANGED, update);
      window.removeEventListener('storage', update);
    };
  }, []);

  return [choice, saveTheme] as const;
};

/** Draws a chart again when the theme changes. */
export const useIsDark = () => {
  const [dark, setDark] = useState(isDark);

  useEffect(() => {
    const update = () => setDark(isDark());
    update();
    window.addEventListener(CHANGED, update);

    return () => window.removeEventListener(CHANGED, update);
  }, []);

  return dark;
};
