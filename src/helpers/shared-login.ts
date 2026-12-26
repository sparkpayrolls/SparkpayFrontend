import { Workspaces } from 'src/api/types';
import { config } from './config';

/** Where employers start. */
export const EMPLOYER_HOME = '/overview';

const LAST_CHOICE = 'sparkpay_last_workspace';

/** Pages that would send a logged-in person round in a circle. */
const NOT_AFTER_LOGIN = /^\/(login|logout|create-account)(\/|$)/;

/**
 * The `goto` in a link, if it is a page on this website. Anything that could
 * lead to another website is ignored.
 */
export const safePath = (goto: unknown): string | undefined => {
  if (typeof goto !== 'string' || !goto.startsWith('/')) return undefined;

  try {
    // the browser's own reading of the address, so tricks such as //, /\ and
    // hidden tabs are judged the way the browser would follow them
    const { origin } = window.location;
    const url = new URL(goto, origin);
    if (url.origin !== origin || url.pathname.startsWith('//')) {
      return undefined;
    }
    return NOT_AFTER_LOGIN.test(url.pathname)
      ? undefined
      : `${url.pathname}${url.search}${url.hash}`;
  } catch (error) {
    return undefined;
  }
};

/** The employee app's address from our settings, or undefined if not set. */
export const employeeAppUrl = (path = ''): string | undefined => {
  const base = config().employeeAppUrl;
  return base && /^https?:\/\//.test(base)
    ? `${base.replace(/\/+$/, '')}${path}`
    : undefined;
};

/** The challenge sent by the employee app: a SHA-256 in base64url. */
export const readChallenge = (query: {
  app?: unknown;
  challenge?: unknown;
}): string | undefined =>
  query.app === 'employee' &&
  typeof query.challenge === 'string' &&
  /^[A-Za-z0-9_-]{43}$/.test(query.challenge)
    ? query.challenge
    : undefined;

export type LastChoice = {
  to: 'employer' | 'employee';
  /** The job last opened in the employee app. */
  job?: string;
};

/** What this person last chose on this device. Holds IDs only. */
export const readChoice = (userId: string): LastChoice | undefined => {
  try {
    const { user, to, job } = JSON.parse(
      localStorage.getItem(LAST_CHOICE) || '{}',
    );
    return user === userId && (to === 'employer' || to === 'employee')
      ? { to, job }
      : undefined;
  } catch (error) {
    return undefined;
  }
};

export const saveChoice = (userId: string, choice: LastChoice) => {
  try {
    const job = choice.job || readChoice(userId)?.job;
    localStorage.setItem(
      LAST_CHOICE,
      JSON.stringify({ user: userId, to: choice.to, job }),
    );
  } catch (error) {
    // storage is full or blocked: they will be asked again next time
  }
};

/** `?to=pay` and `?to=manage` in the two websites' menus. */
export const readWish = (to: unknown): LastChoice['to'] | undefined =>
  (({ pay: 'employee', manage: 'employer' } as const)[to as 'pay' | 'manage']);

export type Destination =
  | { go: 'employer'; path: string }
  | { go: 'employee'; job: string }
  /** Ask. `jobsOnly` when they came from the employee app. */
  | { go: 'choose'; jobsOnly: boolean }
  /** Not linked to any company. */
  | { go: 'nowhere' };

/** Someone invited to a company has nothing to open until they accept. */
const isInvite = (path: string) => /[?&]inviteToken=/.test(path);

export const findDestination = (
  { employer, employee }: Workspaces,
  {
    goto,
    fromEmployeeApp = false,
    wants,
    choice,
  }: {
    /** Already checked with `safePath`. */
    goto?: string;
    fromEmployeeApp?: boolean;
    /** Picked from a menu, so it wins over the last choice. */
    wants?: LastChoice['to'];
    choice?: LastChoice;
  },
): Destination => {
  const toJob = (jobsOnly: boolean): Destination => {
    const known =
      employee.length === 1
        ? employee[0]
        : wants !== 'employee' && employee.find(({ id }) => id === choice?.job);
    return known
      ? { go: 'employee', job: known.id }
      : { go: 'choose', jobsOnly };
  };

  if (employee.length && (fromEmployeeApp || wants === 'employee')) {
    return toJob(true);
  }
  if (employer.length && wants === 'employer') {
    return { go: 'employer', path: EMPLOYER_HOME };
  }
  if (goto && (employer.length || isInvite(goto))) {
    return { go: 'employer', path: goto };
  }
  if (employer.length && employee.length) {
    if (!choice) return { go: 'choose', jobsOnly: false };
    if (choice.to === 'employee') return toJob(false);
  }
  if (employer.length) return { go: 'employer', path: EMPLOYER_HOME };
  if (employee.length) return toJob(false);

  return { go: 'nowhere' };
};
