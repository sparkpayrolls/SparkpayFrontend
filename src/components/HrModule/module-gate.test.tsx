import { screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { Administrator, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { renderWithStore } from '../../../test/render-with-store';
import { ModuleGate } from './module-gate.component';

jest.mock('src/api', () => ({
  $api: {
    session: { getWorkspaces: jest.fn() },
    hrModules: { getOpenModules: jest.fn() },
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
    config.setEnv({
      NEXT_PUBLIC_FEATURE_APPROVALS: 'true',
      NEXT_PUBLIC_FEATURE_ASK_HR: 'true',
      NEXT_PUBLIC_FEATURE_SPEAK_UP: 'true',
      NEXT_PUBLIC_FEATURE_TIME_TRACKING: 'true',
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
    ['/speak-up/settings', 'Speak up'],
    ['/time-tracking/reports', 'Time tracking'],
    ['/employees/documents', 'Documents'],
    ['/employees/letters/templates/[id]', 'Documents'],
    ['/employees/onboarding/[id]', 'Onboarding'],
    ['/employees/exits/[id]', 'Exit checklist'],
  ])('explains %s when it is not in the plan', async (pathname, title) => {
    getOpenModules.mockResolvedValue({});
    open(pathname);

    expect(
      await screen.findByRole('heading', { name: title }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(`${title} is not in your plan. Contact us to add it.`),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contact us' })).toHaveAttribute(
      'href',
      `mailto:support@sparkpayhq.com?subject=${encodeURIComponent(
        `Add ${title} to our plan`,
      )}`,
    );
    // the closed page never ran, so it asked the server for nothing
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
    await screen.findByRole('link', { name: 'Contact us' });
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

    await screen.findByRole('link', { name: 'Contact us' });
    expect(pageLoaded).not.toHaveBeenCalled();
  });

  it('shows the page when the server cannot say', async () => {
    getOpenModules.mockRejectedValue(new Error('Network Error'));
    open('/ask-hr');

    expect(await screen.findByText('The page')).toBeInTheDocument();
  });

  it.each(['/payroll', '/employees', '/employees/profiles', '/overview'])(
    'never asks about %s, which is not an HR module',
    (pathname) => {
      open(pathname);

      expect(screen.getByText('The page')).toBeInTheDocument();
      expect(getOpenModules).not.toHaveBeenCalled();
    },
  );

  it('leaves a module we have not released to its page', () => {
    config.setEnv({});
    open('/ask-hr');

    expect(screen.getByText('The page')).toBeInTheDocument();
    expect(getOpenModules).not.toHaveBeenCalled();
  });

  it('leaves someone without access, or with no company, to the page', async () => {
    const { unmount } = open('/ask-hr', adminWith('Payroll'));
    expect(screen.getByText('The page')).toBeInTheDocument();
    unmount();
    open('/ask-hr', null);
    expect(screen.getByText('The page')).toBeInTheDocument();
    await waitFor(() => expect(getOpenModules).not.toHaveBeenCalled());
  });
});
