import { useEffect, useLayoutEffect } from 'react';
import { isFeatureOn } from './features';

const FONT =
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';

// The dashboard, plus logging in and signing up. The public website keeps its
// own design.
const PAGES =
  /^\/(administrators|approvals|ask-hr|audit|check-inbox|create-account|employees|forgot-password|login|organisations|overview|payroll|profile|remittance-payments|reset-password|time-tracking|transactions|verify-email)(\/|$)/;

export const hasNewLook = (pathname: string) =>
  isFeatureOn('newLook') && PAGES.test(pathname);

const useBrowserLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Puts the new look on the whole page, pop-ups and side panels included. */
export const useNewLook = (pathname: string, configReady: boolean) => {
  const on = configReady && hasNewLook(pathname);

  useBrowserLayoutEffect(() => {
    if (!on) return;

    if (!document.querySelector(`link[href="${FONT}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = FONT;
      document.head.appendChild(link);
    }
    document.documentElement.classList.add('new-look');

    return () => document.documentElement.classList.remove('new-look');
  }, [on]);
};
