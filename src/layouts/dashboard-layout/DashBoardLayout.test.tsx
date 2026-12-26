import { screen, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { Administrator, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { renderWithStore } from '../../../test/render-with-store';
import DashboardLayout from './DashBoardLayout';

jest.mock('src/api', () => ({
  $api: { session: { getWorkspaces: jest.fn() } },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;

const administratorWith = (group: string) =>
  ({
    id: 'admin-1',
    isRoot: false,
    role: { name: 'Viewer', permissions: [{ group, level: 'read' }] },
  } as unknown as Administrator);

describe('DashboardLayout', () => {
  beforeEach(() => {
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/employees',
      asPath: '/employees',
      query: {},
      replace: jest.fn(),
    });
  });

  it('shows the page content and who is signed in', () => {
    renderWithStore(
      <DashboardLayout pageTitle="Employees">
        <p>Page content</p>
      </DashboardLayout>,
      { user },
    );

    expect(
      within(screen.getByRole('main')).getByText('Page content'),
    ).toBeVisible();
    expect(screen.getByText('Ada Test')).toBeInTheDocument();
  });

  it('offers My pay and leave to someone who also has a job (L-03)', async () => {
    const getWorkspaces = $api.session.getWorkspaces as jest.Mock;
    getWorkspaces.mockResolvedValue({
      employer: [],
      employee: [{ id: 'j1', status: 'active', company: {} }],
    });
    const { unmount } = renderWithStore(<DashboardLayout pageTitle="Pay" />, {
      user,
    });
    expect(screen.getByRole('link', { name: 'Logout' })).toHaveAttribute(
      'href',
      '/logout',
    );
    expect(getWorkspaces).not.toHaveBeenCalled();
    unmount();

    config.setEnv({
      NEXT_PUBLIC_FEATURE_SHARED_LOGIN: 'true',
      NEXT_PUBLIC_EMPLOYEE_APP_URL: 'https://me.example',
    });
    try {
      renderWithStore(<DashboardLayout pageTitle="Pay" />, { user });
      const logout = screen.getByRole('link', { name: 'Logout' });
      expect(
        await screen.findByRole('link', { name: 'My pay and leave' }),
      ).toHaveAttribute('href', '/login?to=pay');
      // the same link as before, not one that changed its meaning
      expect(logout).toHaveTextContent('Logout');
    } finally {
      config.setEnv({});
    }
  });

  it('only links to the pages the role can read', () => {
    renderWithStore(<DashboardLayout pageTitle="Employees" />, {
      user,
      administrator: administratorWith('Employee'),
    });

    expect(screen.getByRole('link', { name: 'Employees' })).toHaveAttribute(
      'href',
      '/employees',
    );
    expect(screen.queryByRole('link', { name: 'Payroll' })).toBeNull();
  });

  it('links to Approvals only while its switch is on (F-04)', () => {
    const props = { user, administrator: administratorWith('Employee') };
    const { unmount } = renderWithStore(
      <DashboardLayout pageTitle="Employees" />,
      props,
    );
    expect(screen.queryByRole('link', { name: 'Approvals' })).toBeNull();
    unmount();

    config.setEnv({ NEXT_PUBLIC_FEATURE_APPROVALS: 'true' });
    try {
      renderWithStore(<DashboardLayout pageTitle="Employees" />, props);
      expect(screen.getByRole('link', { name: 'Approvals' })).toHaveAttribute(
        'href',
        '/approvals',
      );
    } finally {
      config.setEnv({});
    }
  });

  it.each([
    ['Ask HR', '/ask-hr', 'NEXT_PUBLIC_FEATURE_ASK_HR'],
    ['Speak up', '/speak-up', 'NEXT_PUBLIC_FEATURE_SPEAK_UP'],
    ['Time tracking', '/time-tracking', 'NEXT_PUBLIC_FEATURE_TIME_TRACKING'],
  ])('links to %s only while its switch is on', (name, href, variable) => {
    const props = { user, administrator: administratorWith('Employee') };
    const { unmount } = renderWithStore(
      <DashboardLayout pageTitle="Employees" />,
      props,
    );
    expect(screen.queryByRole('link', { name })).toBeNull();
    unmount();

    config.setEnv({ [variable]: 'true' });
    try {
      renderWithStore(<DashboardLayout pageTitle="Employees" />, props);
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    } finally {
      config.setEnv({});
    }
  });

  it('links to Leave policies only while its switch is on (M04-01)', () => {
    const props = { user, administrator: administratorWith('Employee') };
    const { unmount } = renderWithStore(
      <DashboardLayout pageTitle="Employees" />,
      props,
    );
    expect(screen.queryByRole('link', { name: 'Leave policies' })).toBeNull();
    unmount();

    config.setEnv({ NEXT_PUBLIC_FEATURE_LEAVE: 'true' });
    try {
      renderWithStore(<DashboardLayout pageTitle="Employees" />, props);
      expect(
        screen.getByRole('link', { name: 'Leave policies' }),
      ).toHaveAttribute('href', '/leave/policies');
    } finally {
      config.setEnv({});
    }
  });
});
