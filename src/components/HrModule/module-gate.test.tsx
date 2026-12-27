import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { Administrator, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { renderWithStore } from '../../../test/render-with-store';
import { ModuleGate } from './module-gate.component';

jest.mock('src/api', () => ({
  $api: {
    session: { getWorkspaces: jest.fn() },
    hrModules: {
      getOpenModules: jest.fn(),
      getSuiteRequest: jest.fn(),
      requestSuite: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const getOpenModules = $api.hrModules.getOpenModules as jest.Mock;
const pageLoaded = jest.fn();
const Page = () => {
  pageLoaded();
  return <p>The page</p>;
};
const user = { id: 'u1', firstname: 'Ada', emailVerified: true } as User;

// each test is another company, as the last answer is kept between pages
let company = 0;
const adminWith = (group: string) =>
  ({
    id: 'a1',
    isRoot: false,
    company: { id: `company-${company}`, name: 'Acme' },
    role: { name: 'Viewer', permissions: [{ group, level: 'read' }] },
  } as unknown as Administrator);
const open = (
  pathname: string,
  administrator: Administrator | null = adminWith('Employee'),
) => {
  (useRouter as jest.Mock).mockReturnValue({
    pathname,
    asPath: pathname,
    query: {},
    replace: jest.fn(),
  });
  return renderWithStore(
    <ModuleGate>
      <Page />
    </ModuleGate>,
    { user, administrator },
  );
};

describe('ModuleGate (B-04)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    company += 1;
    ($api.hrModules.getSuiteRequest as jest.Mock).mockResolvedValue({
      requestedAt: null,
      features: [],
      prices: [],
    });
    config.setEnv({
      NEXT_PUBLIC_FEATURE_APPROVALS: 'true',
      NEXT_PUBLIC_FEATURE_ASK_HR: 'true',
      NEXT_PUBLIC_FEATURE_LEAVE: 'true',
      NEXT_PUBLIC_FEATURE_SPEAK_UP: 'true',
      NEXT_PUBLIC_FEATURE_TIME_TRACKING: 'true',
      NEXT_PUBLIC_FEATURE_CLAIMS: 'true',
      NEXT_PUBLIC_FEATURE_STAFF_LOANS: 'true',
      NEXT_PUBLIC_FEATURE_DOCUMENTS: 'true',
      NEXT_PUBLIC_FEATURE_ONBOARDING: 'true',
      NEXT_PUBLIC_FEATURE_EXITS: 'true',
    });
  });
  afterEach(() => config.setEnv({}));

  it.each([
    ['/approvals', 'Approvals'],
    ['/ask-hr', 'Ask HR'],
    ['/ask-hr/[id]', 'Ask HR'],
    ['/leave', 'Leave'],
    ['/leave/policies', 'Leave'],
    ['/speak-up/settings', 'Speak Up'],
    ['/time-tracking/reports', 'Time Tracking'],
    ['/claims/settings', 'Claims'],
    ['/employees/documents', 'Documents'],
    ['/employees/letters/templates/[id]', 'Documents'],
    ['/employees/onboarding/[id]', 'Onboarding'],
    ['/employees/exits/[id]', 'Leaving'],
  ])('explains %s when it is not in the plan', async (pathname, title) => {
    getOpenModules.mockResolvedValue({});
    open(pathname);

    expect(
      await screen.findByRole('heading', { name: title }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `${title} is part of the HR Suite, which is not switched on for you yet.`,
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Request access' }),
    ).toBeInTheDocument();
    // the closed page never ran, so it asked the server for nothing
    expect(pageLoaded).not.toHaveBeenCalled();
  });

  it.each([
    ['/leave', ['leave'], null],
    ['/employees/exits/[id]', ['onboarding'], /Onboarding and Leaving come together/],
  ])('asks only for the module of %s', async (pathname, features, words) => {
    const requestSuite = $api.hrModules.requestSuite as jest.Mock;
    requestSuite.mockResolvedValue({
      requestedAt: '2026-12-27T09:00:00.000Z',
      features,
      prices: [],
    });
    getOpenModules.mockResolvedValue({});
    open(pathname);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Request access' }),
    );
    if (words) expect(screen.getByText(words)).toBeInTheDocument();

    expect(
      await screen.findByText(/^Asked for on December 27, 2026/),
    ).toBeInTheDocument();
    expect(requestSuite).toHaveBeenCalledWith({ features });
  });

  it('can still ask while another feature waits', async () => {
    ($api.hrModules.getSuiteRequest as jest.Mock).mockResolvedValue({
      requestedAt: '2026-12-26T09:00:00.000Z',
      features: ['claims'],
      prices: [],
    });
    getOpenModules.mockResolvedValue({});
    open('/leave');

    expect(
      await screen.findByRole('button', { name: 'Request access' }),
    ).toBeInTheDocument();
  });

  it('asks an older server for the whole HR Suite', async () => {
    ($api.hrModules.getSuiteRequest as jest.Mock).mockResolvedValue({
      requestedAt: null,
    });
    const requestSuite = $api.hrModules.requestSuite as jest.Mock;
    requestSuite.mockResolvedValue({ requestedAt: '2026-12-27T09:00:00.000Z' });
    getOpenModules.mockResolvedValue({});
    open('/leave');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Request access' }),
    );

    expect(
      await screen.findByText(/You asked for access on December 27, 2026/),
    ).toBeInTheDocument();
    expect(requestSuite).toHaveBeenCalledWith(undefined);
  });

  it('explains Staff Loans to people who can see payroll', async () => {
    getOpenModules.mockResolvedValue({});
    open('/staff-loans', adminWith('Payroll'));

    expect(
      await screen.findByRole('heading', { name: 'Staff Loans' }),
    ).toBeInTheDocument();
    // asking needs the Employee permission
    expect(
      screen.getByText(/administrator who can see employees can ask/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Request access' })).toBeNull();
    expect(pageLoaded).not.toHaveBeenCalled();
  });

  it('shows the page when the module is open', async () => {
    getOpenModules.mockResolvedValue({ askHr: true });
    open('/ask-hr');

    expect(screen.queryByText('The page')).toBeNull();
    expect(await screen.findByText('The page')).toBeInTheDocument();
  });

  it('opens a module bought since the last page', async () => {
    getOpenModules.mockResolvedValueOnce({}).mockResolvedValue({ askHr: true });
    const { unmount } = open('/ask-hr');
    await screen.findByRole('button', { name: 'Request access' });
    unmount();
    open('/ask-hr');

    expect(await screen.findByText('The page')).toBeInTheDocument();
  });

  it("never uses another company's answer", async () => {
    getOpenModules.mockResolvedValueOnce({ askHr: true });
    const { unmount } = open('/ask-hr');
    await screen.findByText('The page');
    unmount();
    pageLoaded.mockClear();
    company += 1;
    getOpenModules.mockResolvedValue({});
    open('/ask-hr');

    await screen.findByRole('button', { name: 'Request access' });
    expect(pageLoaded).not.toHaveBeenCalled();
  });

  it('shows the page when the server cannot say', async () => {
    getOpenModules.mockRejectedValue(new Error('Network Error'));
    open('/ask-hr');

    expect(await screen.findByText('The page')).toBeInTheDocument();
  });

  it.each(['/payroll', '/employees', '/employees/profiles', '/overview'])(
    'never holds up %s, which is not an HR module',
    (pathname) => {
      // still asked, for the menu
      getOpenModules.mockReturnValue(new Promise(() => undefined));
      open(pathname);

      expect(screen.getByText('The page')).toBeInTheDocument();
    },
  );

  it('leaves a module we have not released to its page', () => {
    config.setEnv({});
    open('/ask-hr');

    expect(screen.getByText('The page')).toBeInTheDocument();
    expect(getOpenModules).not.toHaveBeenCalled();
  });

  it('leaves a payroll administrator on an HR page to that page', async () => {
    getOpenModules.mockResolvedValue({});
    open('/ask-hr', adminWith('Payroll'));

    // asked, because Staff Loans may be theirs
    await waitFor(() => expect(getOpenModules).toHaveBeenCalled());
    expect(await screen.findByText('The page')).toBeInTheDocument();
  });

  it('leaves someone without access, or with no company, to the page', async () => {
    const { unmount } = open('/ask-hr', adminWith('Company'));
    expect(screen.getByText('The page')).toBeInTheDocument();
    unmount();
    open('/ask-hr', null);
    expect(screen.getByText('The page')).toBeInTheDocument();
    await waitFor(() => expect(getOpenModules).not.toHaveBeenCalled());
  });
});
