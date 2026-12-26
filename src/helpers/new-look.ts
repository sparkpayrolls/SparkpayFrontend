import { useEffect, useLayoutEffect } from 'react';
import { isFeatureOn } from './features';

const FONT =
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';

// Pages of the signed-in dashboard. The public website keeps its own design,
// and the log-in and sign-up screens follow in a later part of V-10.
const DASHBOARD =
  /^\/(administrators|approvals|audit|employees|organisations|overview|payroll|profile|remittance-payments|transactions)(\/|$)/;

export const hasNewLook = (pathname: string) =>
  isFeatureOn('newLook') && DASHBOARD.test(pathname);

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
