import { createContext } from 'react';
import {
  ApprovalsSvg,
  AskHrSvg,
  ClaimsSvg,
  DocumentsSvg,
  LeaveSvg,
  LeavingSvg,
  OnboardingSvg,
  SpeakUpSvg,
  StaffLoansSvg,
  TimeTrackingSvg,
} from '@/components/svg';
import { SparkIconName } from '@/components/Icon/spark-icon.component';
import { Administrator, HrModuleKey, HrModules } from 'src/api/types';
import { isFeatureOn, WebsiteFeature } from './features';
import { Util } from './util';

/** "Leave", "Leave and Claims", "Leave, Claims and Documents". */
export const listWords = (words: string[]) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;

export const HR_SUITE_PATH = '/hr-suite';

/** Where the employer chooses what employees see (L-05). */
export const STAFF_VIEW_PATH = '/hr-suite/employees-see';

/** The company's own HR bills (B-03). */
export const HR_BILLS_PATH = '/hr-suite/bills';

export type HrModuleInfo = {
  key: HrModuleKey;
  href: string;
  /** its picture in the menu, in each look */
  // eslint-disable-next-line no-undef
  Icon(): JSX.Element;
  icon: SparkIconName;
  /** The pages that belong to it, sub-pages included. */
  path: RegExp;
  /** The website's own switch. While it is off the module is not released. */
  website: WebsiteFeature;
  /** The permission that opens it. Employee, unless it is about money. */
  group?: 'Employee' | 'Payroll';
  title: string;
  description: string;
};

/**
 * The HR Suite, in menu order, and what an employer reads about a part that is
 * not switched on for them (B-04). A new HR module is added here.
 */
const HR_MODULES: HrModuleInfo[] = [
  {
    key: 'approvals',
    href: '/approvals',
    Icon: ApprovalsSvg,
    icon: 'circle-check',
    path: /^\/approvals(\/|$)/,
    website: 'approvals',
    title: 'Approvals',
    description:
      'See every request waiting for a decision in one place, and approve or decline it. Line managers can decide for their own team.',
  },
  {
    key: 'askHr',
    href: '/ask-hr',
    Icon: AskHrSvg,
    icon: 'message-circle',
    path: /^\/ask-hr(\/|$)/,
    website: 'askHr',
    title: 'Ask HR',
    description:
      'Your employees send HR their questions from their own app. You answer here, share the work and see which replies are late.',
  },
  {
    key: 'leave',
    href: '/leave',
    Icon: LeaveSvg,
    icon: 'calendar-event',
    path: /^\/leave(\/|$)/,
    website: 'leave',
    title: 'Leave',
    description:
      'Your employees ask for leave in the app. See who is away, what each person has left, and set the rules.',
  },
  {
    key: 'speakUp',
    href: '/speak-up',
    Icon: SpeakUpSvg,
    icon: 'speakerphone',
    path: /^\/speak-up(\/|$)/,
    website: 'speakUp',
    title: 'Speak Up',
    description:
      'Your employees can report a concern without giving their name. The people you choose read it and reply.',
  },
  {
    key: 'timeTracker',
    href: '/time-tracking',
    Icon: TimeTrackingSvg,
    icon: 'clock',
    path: /^\/time-tracking(\/|$)/,
    website: 'timeTracking',
    title: 'Time Tracking',
    description:
      'Your employees record the time they spend on each project. You see their weekly timesheets and reports.',
  },
  {
    key: 'claims',
    href: '/claims',
    Icon: ClaimsSvg,
    icon: 'cash',
    path: /^\/claims(\/|$)/,
    website: 'claims',
    title: 'Claims',
    description:
      'Your employees claim overtime, allowances and what they spent for work, and see the amount before they send it.',
  },
  {
    key: 'loans',
    href: '/staff-loans',
    Icon: StaffLoansSvg,
    icon: 'coins',
    path: /^\/staff-loans(\/|$)/,
    website: 'staffLoans',
    group: 'Payroll',
    title: 'Staff Loans',
    description:
      'Lend to your employees without interest. Each repayment is taken from their salary in payroll, and you both see what is left.',
  },
  {
    key: 'documents',
    href: '/employees/documents',
    Icon: DocumentsSvg,
    icon: 'folder',
    path: /^\/employees\/(documents|letters)(\/|$)/,
    website: 'documents',
    title: 'Documents',
    description:
      'Share policies, send letters to sign and ask your employees for documents, all in one place.',
  },
  {
    key: 'onboarding',
    href: '/employees/onboarding',
    Icon: OnboardingSvg,
    icon: 'user-plus',
    path: /^\/employees\/onboarding(\/|$)/,
    website: 'onboarding',
    title: 'Onboarding',
    description:
      'Give every new hire a checklist for their first weeks, and see which steps are done and which are late.',
  },
  {
    // sold with onboarding, so the same key
    key: 'onboarding',
    href: '/employees/exits',
    Icon: LeavingSvg,
    icon: 'door-exit',
    path: /^\/employees\/exits(\/|$)/,
    website: 'exits',
    title: 'Leaving',
    description:
      'Give everyone who leaves a checklist, and see who has confirmed each step before their last day.',
  },
];

/** The parts we have released. None: the HR Suite does not exist yet. */
export const releasedHrModules = (): HrModuleInfo[] =>
  HR_MODULES.filter(({ website }) => isFeatureOn(website));

/** What is asked for and paid for as one: every page that shares a key. */
export type HrFeatureInfo = {
  key: HrModuleKey;
  title: string;
  modules: HrModuleInfo[];
};

/** The released parts, once for each feature. "Onboarding and Leaving" is one. */
export const releasedHrFeatures = (): HrFeatureInfo[] =>
  releasedHrModules().reduce((all, hrModule) => {
    const same = all.find(({ key }) => key === hrModule.key);
    if (!same) {
      return all.concat({
        key: hrModule.key,
        title: hrModule.title,
        modules: [hrModule],
      });
    }
    same.modules.push(hrModule);
    same.title = listWords(same.modules.map(({ title }) => title));

    return all;
  }, [] as HrFeatureInfo[]);

export const canOpenHrModule = (
  { group = 'Employee' }: Pick<HrModuleInfo, 'group'>,
  administrator: Administrator | null,
) => Util.canActivate([[group, 'read']], administrator);

/** The released parts this administrator's role lets them open. */
export const hrModulesFor = (administrator: Administrator | null) =>
  releasedHrModules().filter((hrModule) =>
    canOpenHrModule(hrModule, administrator),
  );

/**
 * What the company can open, asked for once above every page. `undefined`
 * while asking. `null` when nobody could say: show everything then, as the
 * server still refuses a closed module.
 */
export const OpenModules = createContext<HrModules | null | undefined>(null);

/** The released HR module a page belongs to. Payroll pages have none. */
export const hrModuleFor = (pathname: string): HrModuleInfo | undefined =>
  releasedHrModules().find(({ path }) => path.test(pathname));
