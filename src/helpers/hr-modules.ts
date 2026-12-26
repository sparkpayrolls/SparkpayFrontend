import { HrModuleKey } from 'src/api/types';
import { isFeatureOn, WebsiteFeature } from './features';

type HrModuleInfo = {
  key: HrModuleKey;
  /** The pages that belong to it, sub-pages included. */
  path: RegExp;
  /** The website's own switch. While it is off the module is not released. */
  website: WebsiteFeature;
  title: string;
  description: string;
};

/**
 * What an employer reads about a module that is not in their plan (B-04). A
 * new HR module adds its pages here.
 */
const HR_MODULES: HrModuleInfo[] = [
  {
    key: 'approvals',
    path: /^\/approvals(\/|$)/,
    website: 'approvals',
    title: 'Approvals',
    description:
      'See every request waiting for a decision in one place, and approve or decline it. Line managers can decide for their own team.',
  },
  {
    key: 'askHr',
    path: /^\/ask-hr(\/|$)/,
    website: 'askHr',
    title: 'Ask HR',
    description:
      'Your employees send HR their questions from their own app. You answer here, share the work and see which replies are late.',
  },
  {
    key: 'speakUp',
    path: /^\/speak-up(\/|$)/,
    website: 'speakUp',
    title: 'Speak up',
    description:
      'Your employees can report a concern without giving their name. The people you choose read it and reply.',
  },
  {
    key: 'timeTracker',
    path: /^\/time-tracking(\/|$)/,
    website: 'timeTracking',
    title: 'Time tracking',
    description:
      'Your employees record the time they spend on each project. You see their weekly timesheets and reports.',
  },
  {
    key: 'documents',
    path: /^\/employees\/(documents|letters)(\/|$)/,
    website: 'documents',
    title: 'Documents',
    description:
      'Share policies, send letters to sign and ask your employees for documents, all in one place.',
  },
  {
    key: 'onboarding',
    path: /^\/employees\/onboarding(\/|$)/,
    website: 'onboarding',
    title: 'Onboarding',
    description:
      'Give every new hire a checklist for their first weeks, and see which steps are done and which are late.',
  },
  {
    // sold with onboarding, so the same key
    key: 'onboarding',
    path: /^\/employees\/exits(\/|$)/,
    website: 'exits',
    title: 'Exit checklist',
    description:
      'Give everyone who leaves a checklist, and see who has confirmed each step before their last day.',
  },
];

/** The released HR module a page belongs to. Payroll pages have none. */
export const hrModuleFor = (pathname: string): HrModuleInfo | undefined =>
  HR_MODULES.find(
    ({ path, website }) => path.test(pathname) && isFeatureOn(website),
  );
