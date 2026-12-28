import { useEffect, useLayoutEffect } from 'react';

const FONTS = [
  // every weight the dashboard uses
  'https://fonts.googleapis.com/css2?family=Karla:wght@400;500;600;700&display=swap',
  // Karla has no naira sign or Yoruba letters: only those come from Plus Jakarta Sans
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap&text=%E2%82%A6%E2%82%B5%E1%BA%B8%E1%BA%B9%E1%BB%8C%E1%BB%8D%E1%B9%A2%E1%B9%A3',
];

// The dashboard, plus logging in and signing up. The public website keeps its
// own design.
export const DASHBOARD_PAGES =
  /^\/(administrators|approvals|ask-hr|audit|check-inbox|claims|create-account|employees|forgot-password|hr-suite|leave|login|logout|organisations|overview|payroll|profile|remittance-payments|reset-password|speak-up|staff-loans|time-tracking|transactions|verify-email)(\/|$)/;

/**
 * V-18: the dashboard has one look, Modern with Legacy's tables, number cards
 * and spacing. The .new-look class on the page marks a dashboard page.
 */
export const hasNewLook = (pathname: string) => DASHBOARD_PAGES.test(pathname);

const useBrowserLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Puts the dashboard look on the whole page, pop-ups and side panels included. */
export const useNewLook = (pathname: string) => {
  const on = hasNewLook(pathname);

  useBrowserLayoutEffect(() => {
    if (!on) return;

    FONTS.forEach((href) => {
      if (document.querySelector(`link[href="${href}"]`)) return;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    });
    document.documentElement.classList.add('new-look');

    return () => document.documentElement.classList.remove('new-look');
  }, [on]);
};
